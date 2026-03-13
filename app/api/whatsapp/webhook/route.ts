import { NextRequest, NextResponse } from "next/server";
import { handleBotMessage } from "@/lib/whatsapp-bot";
import { sendText, getStatus } from "@/lib/whatsapp";
import { prisma } from "@/lib/prisma";
import { initScheduler } from "@/lib/cron-scheduler";

// Initialize scheduled reports when webhook is first loaded
try { initScheduler(); } catch {}

// Store processed message IDs to avoid duplicate replies
const processedMessages = new Set<string>();
const MAX_PROCESSED = 500;

function getAllowedPhones(): string[] | null {
  const phones = process.env.WHATSAPP_BOT_PHONES;
  if (!phones || phones === "*") return null;
  return phones.split(",").map(p => p.trim()).filter(Boolean);
}

function isAllowed(senderPhone: string): boolean {
  const allowed = getAllowedPhones();
  if (!allowed) return true;
  const clean = senderPhone.replace(/@.*$/, "").replace(/[^0-9]/g, "");
  return allowed.some(p => {
    const pClean = p.replace(/[^0-9]/g, "");
    return clean.endsWith(pClean) || pClean.endsWith(clean);
  });
}

// POST /api/whatsapp/webhook — receives incoming messages from Baileys
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages = body.messages || (body.message ? [body] : []);

    for (const msg of messages) {
      const key = msg.key || msg.messageKey;
      if (!key) continue;
      if (key.fromMe) continue;

      const remoteJid = key.remoteJid || "";
      const isGroup = remoteJid.endsWith("@g.us");

      const msgId = key.id || `${remoteJid}-${Date.now()}`;
      if (processedMessages.has(msgId)) continue;
      processedMessages.add(msgId);
      if (processedMessages.size > MAX_PROCESSED) {
        const first = processedMessages.values().next().value;
        if (first) processedMessages.delete(first);
      }

      // For DMs check allowed, for groups let bot handle it
      const senderPhone = isGroup
        ? (key.participant || remoteJid).replace(/@.*$/, "")
        : remoteJid.replace(/@.*$/, "");
      if (!isGroup && !isAllowed(senderPhone)) continue;

      // Extract message content
      const messageContent = msg.message || {};
      const hasImage = !!messageContent.imageMessage;
      const imageCaption = messageContent.imageMessage?.caption || "";

      const text =
        messageContent.conversation ||
        messageContent.extendedTextMessage?.text ||
        imageCaption ||
        messageContent.documentMessage?.caption ||
        "";

      if (!hasImage && (!text || text.trim().length === 0)) continue;

      // Process with AI bot v2.0
      const reply = await handleBotMessage(text.trim(), {
        phone: senderPhone,
        isGroup,
        hasImage,
        imageCaption: imageCaption || undefined,
      });

      if (reply && reply.length > 0) {
        await sendText(senderPhone, reply);

        try {
          await prisma.auditLog.create({
            data: {
              action: "whatsapp_bot",
              entity: "message",
              entityId: msgId,
              after: JSON.stringify({
                from: senderPhone,
                isGroup,
                message: text.substring(0, 200),
                reply: reply.substring(0, 200),
              }),
              note: `Bot replied to ${senderPhone}${isGroup ? " (group)" : ""}`,
            },
          });
        } catch {}
      }
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("Webhook error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// GET — health check
export async function GET() {
  const status = getStatus();
  return NextResponse.json({
    bot: "active",
    version: "2.0",
    whatsapp: status.status,
    allowedPhones: getAllowedPhones() || "all",
    features: [
      "search", "invoices", "quotes", "image_id",
      "scheduled_reports", "customer_self_service",
      "reorder_suggest", "location_finder",
      "sales_insights", "predictions", "admin_commands",
      "group_support",
    ],
  });
}
