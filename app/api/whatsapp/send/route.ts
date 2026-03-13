import { NextRequest, NextResponse } from "next/server";
import { sendText, sendFile, isConnected } from "@/lib/waha";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    // Check content length - allow up to 10MB
    const contentLength = parseInt(req.headers.get("content-length") || "0");
    if (contentLength > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Request too large" }, { status: 413 });
    }

    const body = await req.json();
    const { phone, message, invoiceId, pdf, filename } = body;

    if (!phone) {
      return NextResponse.json({ error: "Phone number is required" }, { status: 400 });
    }

    // Check if WAHA is connected
    const connected = await isConnected();
    if (!connected) {
      return NextResponse.json({ error: "WhatsApp is not connected. Go to Settings → WhatsApp to connect." }, { status: 503 });
    }

    let result;

    if (pdf && filename) {
      // Send PDF file with optional caption
      result = await sendFile(phone, pdf, filename, message || undefined);
    } else if (message) {
      // Send text message
      result = await sendText(phone, message);
    } else {
      return NextResponse.json({ error: "Message or PDF is required" }, { status: 400 });
    }

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    // Log audit
    if (invoiceId) {
      try {
        await prisma.auditLog.create({
          data: {
            action: "whatsapp_sent",
            entity: "invoice",
            entityId: invoiceId,
            after: JSON.stringify({ phone, type: pdf ? "pdf" : "text" }),
            note: `Invoice ${pdf ? "PDF" : "message"} sent via WhatsApp to ${phone}`,
          },
        });
      } catch {}
    }

    return NextResponse.json({ success: true, messageId: result.id });
  } catch (e: any) {
    console.error("WhatsApp send error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
