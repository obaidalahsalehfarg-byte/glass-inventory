import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import path from "path";
import fs from "fs";
import QRCode from "qrcode";
import pino from "pino";
import { handleBotMessage } from "./whatsapp-bot";

const AUTH_DIR = path.join(process.cwd(), ".whatsapp-session");
const logger = pino({ level: "silent" });

// Use globalThis to persist across Next.js hot reloads
const g = globalThis as any;
if (!g.__wa) {
  g.__wa = {
    sock: null as ReturnType<typeof makeWASocket> | null,
    qr: null as string | null,
    status: "disconnected" as "disconnected" | "connecting" | "qr" | "connected",
    me: null as { id: string; name: string } | null,
    reconnectTimer: null as NodeJS.Timeout | null,
    botEnabled: true,
    processedMessages: new Set<string>(),
  };
}

const wa = g.__wa;

export function getStatus() {
  return {
    status: wa.status,
    qr: wa.qr,
    me: wa.me,
    botEnabled: wa.botEnabled,
  };
}

export function setBotEnabled(enabled: boolean) {
  wa.botEnabled = enabled;
}

// Check if sender is in allowed list
function isBotAllowed(senderJid: string): boolean {
  const phones = process.env.WHATSAPP_BOT_PHONES;
  if (!phones || phones === "*") return true;
  const clean = senderJid.replace(/@.*$/, "").replace(/[^0-9]/g, "");
  return phones.split(",").some(p => {
    const pClean = p.trim().replace(/[^0-9]/g, "");
    return clean.endsWith(pClean) || pClean.endsWith(clean);
  });
}

export async function startSession(): Promise<{ status: string }> {
  if (wa.status === "connected" && wa.sock) {
    return { status: "already_connected" };
  }

  if (wa.status === "connecting" || wa.status === "qr") {
    return { status: wa.status };
  }

  wa.status = "connecting";
  wa.qr = null;
  wa.me = null;

  try {
    if (!fs.existsSync(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, logger),
      },
      logger,
      printQRInTerminal: false,
      browser: ["Glass Inventory", "Chrome", "1.0.0"],
      generateHighQualityLinkPreview: false,
      syncFullHistory: false,
    });

    wa.sock = sock;

    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        try {
          wa.qr = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
          wa.status = "qr";
        } catch (e) {
          console.error("QR generation error:", e);
        }
      }

      if (connection === "open") {
        wa.status = "connected";
        wa.qr = null;
        const me = sock.user;
        wa.me = me ? { id: me.id, name: me.name || me.id.split("@")[0] } : null;
        console.log("✅ WhatsApp connected as:", wa.me?.name);
      }

      if (connection === "close") {
        const reason = (lastDisconnect?.error as Boom)?.output?.statusCode;
        wa.me = null;
        wa.qr = null;

        if (reason === DisconnectReason.loggedOut) {
          console.log("WhatsApp logged out, clearing session...");
          wa.status = "disconnected";
          wa.sock = null;
          if (fs.existsSync(AUTH_DIR)) {
            fs.rmSync(AUTH_DIR, { recursive: true, force: true });
          }
        } else {
          console.log("WhatsApp disconnected, reconnecting...", reason);
          wa.status = "connecting";
          wa.sock = null;
          if (wa.reconnectTimer) clearTimeout(wa.reconnectTimer);
          wa.reconnectTimer = setTimeout(() => startSession(), 3000);
        }
      }
    });

    sock.ev.on("creds.update", saveCreds);

    // 🤖 AI Bot v2.0 — listen for incoming messages (supports DM + groups)
    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      if (type !== "notify") return;
      if (!wa.botEnabled) return;

      for (const msg of messages) {
        try {
          // Skip our own messages
          if (msg.key.fromMe) continue;

          const jid = msg.key.remoteJid || "";
          if (jid === "status@broadcast") continue;

          // Determine if group message
          const isGroup = jid.endsWith("@g.us");

          // Deduplicate
          const msgId = msg.key.id || "";
          if (wa.processedMessages.has(msgId)) continue;
          wa.processedMessages.add(msgId);
          if (wa.processedMessages.size > 500) {
            const first = wa.processedMessages.values().next().value;
            if (first) wa.processedMessages.delete(first);
          }

          // For DMs, check allowed phones. For groups, bot handles it internally.
          if (!isGroup && !isBotAllowed(jid)) continue;

          // Detect if message has an image
          const hasImage = !!(msg.message?.imageMessage);
          const imageCaption = msg.message?.imageMessage?.caption || "";

          // Extract text
          const text =
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            imageCaption ||
            msg.message?.documentMessage?.caption ||
            "";

          // For image messages without text, still process for glass identification
          if (!hasImage && (!text || text.trim().length === 0)) continue;

          // Get sender phone (for groups, use participant; for DMs, use jid)
          const senderPhone = isGroup
            ? (msg.key.participant || jid).replace(/@.*$/, "")
            : jid.replace(/@.*$/, "");

          console.log(`🤖 Bot message from ${senderPhone}${isGroup ? " (group)" : ""}: ${(text || "[image]").substring(0, 50)}...`);

          // Process with AI bot v2.0
          const reply = await handleBotMessage(text.trim(), {
            phone: senderPhone,
            isGroup,
            hasImage,
            imageCaption: imageCaption || undefined,
          });

          // Send reply (empty reply = bot chose not to respond, e.g. in groups)
          if (reply && reply.length > 0 && wa.sock) {
            await wa.sock.sendMessage(jid, { text: reply });
            console.log(`🤖 Bot replied to ${jid}`);
          }
        } catch (e) {
          console.error("🤖 Bot message handler error:", e);
        }
      }
    });

    return { status: "connecting" };
  } catch (e: any) {
    wa.status = "disconnected";
    console.error("WhatsApp start error:", e);
    return { status: "error" };
  }
}

export async function stopSession(): Promise<{ status: string }> {
  if (wa.reconnectTimer) {
    clearTimeout(wa.reconnectTimer);
    wa.reconnectTimer = null;
  }

  if (wa.sock) {
    try {
      await wa.sock.logout();
    } catch {}
    wa.sock = null;
  }

  wa.status = "disconnected";
  wa.me = null;
  wa.qr = null;

  if (fs.existsSync(AUTH_DIR)) {
    fs.rmSync(AUTH_DIR, { recursive: true, force: true });
  }

  return { status: "disconnected" };
}

function formatPhone(phone: string): string {
  let cleaned = phone.replace(/[^0-9+]/g, "");
  if (cleaned.startsWith("+")) cleaned = cleaned.slice(1);
  if (cleaned.startsWith("00")) cleaned = cleaned.slice(2);
  return `${cleaned}@s.whatsapp.net`;
}

export async function sendText(phone: string, text: string): Promise<{ success: boolean; error?: string }> {
  if (!wa.sock || wa.status !== "connected") {
    return { success: false, error: "WhatsApp not connected" };
  }
  try {
    const jid = formatPhone(phone);
    await wa.sock.sendMessage(jid, { text });
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function sendPdf(
  phone: string,
  pdfBuffer: Buffer,
  filename: string,
  caption?: string
): Promise<{ success: boolean; error?: string }> {
  if (!wa.sock || wa.status !== "connected") {
    return { success: false, error: "WhatsApp not connected" };
  }
  try {
    const jid = formatPhone(phone);
    await wa.sock.sendMessage(jid, {
      document: pdfBuffer,
      mimetype: "application/pdf",
      fileName: filename,
      caption: caption || undefined,
    });
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
