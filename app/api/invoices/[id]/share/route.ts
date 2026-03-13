import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Public endpoint — no auth required (handled in middleware)
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
  const { id } = await params;
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      customer: { select: { name: true, phone: true, address: true } },
      items: { include: { glassItem: { select: { partCode: true, description: true, color: true, dimensions: true } } } },
    },
  });
  if (!invoice || invoice.status === "cancelled") {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  return NextResponse.json({
    number: invoice.number,
    date: invoice.date,
    customer: invoice.customer,
    items: invoice.items.map(i => ({
      partCode: i.glassItem.partCode,
      description: i.glassItem.description,
      color: i.glassItem.color,
      dimensions: i.glassItem.dimensions,
      quantity: i.quantity,
      salePrice: i.salePrice,
      total: i.total,
    })),
    totalAmount: invoice.totalAmount,
    paidAmount: invoice.paidAmount,
    notes: invoice.notes,
  });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}
