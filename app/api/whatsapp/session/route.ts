import { NextRequest, NextResponse } from "next/server";
import { getStatus, startSession, stopSession, setBotEnabled } from "@/lib/whatsapp";

export async function GET() {
  try {
    const state = getStatus();
    return NextResponse.json({
      status: state.status === "connected" ? "WORKING" :
              state.status === "qr" ? "SCAN_QR_CODE" :
              state.status === "connecting" ? "STARTING" :
              "STOPPED",
      qr: state.qr,
      me: state.me,
      botEnabled: state.botEnabled,
    });
  } catch (e: any) {
    return NextResponse.json({ status: "ERROR", error: e.message }, { status: 500 });
  }
}

export async function POST() {
  try {
    const result = await startSession();
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to start" }, { status: 500 });
  }
}

// PUT — toggle bot on/off
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.botEnabled !== undefined) {
      setBotEnabled(!!body.botEnabled);
      return NextResponse.json({ botEnabled: !!body.botEnabled });
    }
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const result = await stopSession();
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to stop" }, { status: 500 });
  }
}
