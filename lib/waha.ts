// WAHA (WhatsApp HTTP API) Client
const WAHA_URL = process.env.WAHA_URL || "http://localhost:3008";
const WAHA_API_KEY = process.env.WAHA_API_KEY || "";
const WAHA_SESSION = process.env.WAHA_SESSION || "default";

function headers() {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (WAHA_API_KEY) h["X-Api-Key"] = WAHA_API_KEY;
  return h;
}

// ── Session Management ──
export async function getSession() {
  try {
    const res = await fetch(`${WAHA_URL}/api/sessions/${WAHA_SESSION}`, { headers: headers() });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

export async function startSession() {
  try {
    const res = await fetch(`${WAHA_URL}/api/sessions/start`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ name: WAHA_SESSION, config: { proxy: null, webhooks: [] } }),
    });
    return await res.json();
  } catch (e: any) { return { error: e.message }; }
}

export async function stopSession() {
  try {
    const res = await fetch(`${WAHA_URL}/api/sessions/stop`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ name: WAHA_SESSION }),
    });
    return await res.json();
  } catch (e: any) { return { error: e.message }; }
}

export async function getQR() {
  try {
    const res = await fetch(`${WAHA_URL}/api/${WAHA_SESSION}/auth/qr`, {
      headers: headers(),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data;
  } catch { return null; }
}

export async function getScreenshot() {
  try {
    const res = await fetch(`${WAHA_URL}/api/screenshot?session=${WAHA_SESSION}`, {
      headers: headers(),
    });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return `data:image/png;base64,${Buffer.from(buf).toString("base64")}`;
  } catch { return null; }
}

// ── Sending Messages ──
export function formatPhone(phone: string): string {
  // Remove everything except digits and +
  let cleaned = phone.replace(/[^0-9+]/g, "");
  // Remove leading +
  if (cleaned.startsWith("+")) cleaned = cleaned.slice(1);
  // Remove leading 00
  if (cleaned.startsWith("00")) cleaned = cleaned.slice(2);
  // Add @c.us suffix for WAHA
  return `${cleaned}@c.us`;
}

export async function sendText(phone: string, text: string) {
  try {
    const chatId = formatPhone(phone);
    const res = await fetch(`${WAHA_URL}/api/sendText`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ session: WAHA_SESSION, chatId, text }),
    });
    return await res.json();
  } catch (e: any) { return { error: e.message }; }
}

export async function sendImage(phone: string, imageUrl: string, caption?: string) {
  try {
    const chatId = formatPhone(phone);
    const res = await fetch(`${WAHA_URL}/api/sendImage`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ session: WAHA_SESSION, chatId, file: { url: imageUrl }, caption }),
    });
    return await res.json();
  } catch (e: any) { return { error: e.message }; }
}

export async function sendFile(phone: string, base64Data: string, filename: string, caption?: string) {
  try {
    const chatId = formatPhone(phone);
    const mimetype = filename.endsWith(".pdf") ? "application/pdf" : "application/octet-stream";
    const res = await fetch(`${WAHA_URL}/api/sendFile`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        session: WAHA_SESSION,
        chatId,
        file: {
          mimetype,
          filename,
          data: base64Data,
        },
        caption,
      }),
    });
    return await res.json();
  } catch (e: any) { return { error: e.message }; }
}

// ── Check connection status ──
export async function isConnected(): Promise<boolean> {
  try {
    const session = await getSession();
    return session?.status === "WORKING";
  } catch { return false; }
}

export { WAHA_URL, WAHA_SESSION };
