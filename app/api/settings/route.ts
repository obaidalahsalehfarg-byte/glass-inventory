import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

async function ensureSettings() {
  const s = await prisma.settings.findUnique({ where: { id: "global" } });
  if (!s) return prisma.settings.create({ data: { id: "global" } });
  return s;
}

export async function GET() {
  try {
    const settings = await ensureSettings();
    return NextResponse.json(settings);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    await ensureSettings();

    const settings = await prisma.settings.update({
      where: { id: "global" },
      data: {
        ...(body.currency !== undefined && { currency: body.currency }),

        ...(body.companyName !== undefined && { companyName: body.companyName }),
        ...(body.companyPhone !== undefined && { companyPhone: body.companyPhone }),
        ...(body.companyAddress !== undefined && { companyAddress: body.companyAddress }),
      },
    });

    return NextResponse.json(settings);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Update failed" }, { status: 500 });
  }
}
