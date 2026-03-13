import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { glassItemId, position } = await req.json();

    if (!glassItemId) return NextResponse.json({ error: "Glass item ID required" }, { status: 400 });

    const existing = await prisma.vehicleGlass.findUnique({
      where: { vehicleId_glassItemId: { vehicleId: id, glassItemId } },
    });
    if (existing) return NextResponse.json({ error: "Already linked" }, { status: 409 });

    const link = await prisma.vehicleGlass.create({
      data: { vehicleId: id, glassItemId, position },
      include: { glassItem: true, vehicle: true },
    });

    return NextResponse.json(link, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Link failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { glassItemId } = await req.json();

    await prisma.vehicleGlass.delete({
      where: { vehicleId_glassItemId: { vehicleId: id, glassItemId } },
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Unlink failed" }, { status: 500 });
  }
}
