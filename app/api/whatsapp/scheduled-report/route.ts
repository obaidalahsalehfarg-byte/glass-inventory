import { NextRequest, NextResponse } from "next/server";
import { sendScheduledReport, generateDailyReport, generateWeeklyReport } from "@/lib/scheduled-reports";

// POST /api/whatsapp/scheduled-report — trigger a report manually or from cron
export async function POST(req: NextRequest) {
  try {
    const { type = "daily" } = await req.json();

    if (type !== "daily" && type !== "weekly") {
      return NextResponse.json({ error: "Type must be 'daily' or 'weekly'" }, { status: 400 });
    }

    await sendScheduledReport(type);
    return NextResponse.json({ ok: true, type });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

// GET /api/whatsapp/scheduled-report?type=daily — preview a report
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "daily";

    const report = type === "weekly"
      ? await generateWeeklyReport()
      : await generateDailyReport();

    return NextResponse.json({ type, report });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
