import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import QRCode from "qrcode";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const item = await prisma.glassItem.findUnique({ where: { id } });
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (!item.barcode) {
      const barcode = `GL-${item.partCode}-${item.id.slice(-6)}`.toUpperCase();
      await prisma.glassItem.update({ where: { id }, data: { barcode } });
      item.barcode = barcode;
    }

    const qrDataUrl = await QRCode.toDataURL(item.barcode, { width: 200, margin: 1 });

    return NextResponse.json({
      barcode: item.barcode,
      qrCode: qrDataUrl,
      item: { partCode: item.partCode, description: item.description, totalCost: item.totalCost },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { barcode } = await req.json();

    if (barcode) {
      const existing = await prisma.glassItem.findFirst({ where: { barcode, NOT: { id } } });
      if (existing) return NextResponse.json({ error: "Barcode already in use" }, { status: 409 });
    }

    const item = await prisma.glassItem.update({ where: { id }, data: { barcode: barcode || null } });
    return NextResponse.json(item);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Update failed" }, { status: 500 });
  }
}
