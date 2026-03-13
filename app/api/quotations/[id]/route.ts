import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, logStockMovement } from "@/lib/audit";
import { checkLowStock } from "@/lib/notifications";
import { getSession } from "@/lib/auth";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const q = await prisma.quotation.findUnique({
      where: { id },
      include: { customer: true, items: { include: { glassItem: true } } },
    });
    if (!q) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(q);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    const body = await req.json();

    const q = await prisma.quotation.findUnique({ where: { id } });
    if (!q) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const data: any = {};
    if (body.status) data.status = body.status;
    if (body.notes !== undefined) data.notes = body.notes;
    if (body.validUntil) data.validUntil = new Date(body.validUntil);

    const updated = await prisma.quotation.update({
      where: { id }, data,
      include: { customer: true, items: { include: { glassItem: true } } },
    });

    await logAudit({ action: "update", entity: "quotation", entityId: id, before: { status: q.status }, after: { status: updated.status }, userId: session?.id });

    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Update failed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    const body = await req.json();

    const q = await prisma.quotation.findUnique({
      where: { id }, include: { customer: true, items: { include: { glassItem: true } } },
    });
    if (!q) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (q.status === "converted") return NextResponse.json({ error: "Already converted" }, { status: 400 });

    const outOfStock: string[] = [];
    for (const item of q.items) {
      if (item.glassItem.quantity < item.quantity) {
        outOfStock.push(`"${item.glassItem.description}" — need ${item.quantity}, only ${item.glassItem.quantity} in stock`);
      }
    }
    if (outOfStock.length > 0) {
      return NextResponse.json({ error: "Out of stock", items: outOfStock }, { status: 409 });
    }

    const invCount = await prisma.invoice.count();
    const invNumber = `INV-${String(invCount + 1).padStart(5, "0")}`;
    const paid = Math.min(body.paidAmount || 0, q.totalAmount);

    const invoice = await prisma.invoice.create({
      data: {
        number: invNumber, customerId: q.customerId,
        date: new Date(), subtotal: q.subtotal,
        discountType: q.discountType, discountValue: q.discountValue,
        taxRate: 0, taxAmount: 0,
        totalAmount: q.totalAmount, paidAmount: paid,
        currency: q.currency, notes: q.notes ? `From ${q.number}: ${q.notes}` : `Converted from ${q.number}`,
        items: {
          create: q.items.map(i => ({
            glassItemId: i.glassItemId, quantity: i.quantity, salePrice: i.salePrice,
            discountPct: i.discountPct, total: i.total,
          })),
        },
        ...(paid > 0 ? { payments: { create: [{ amount: paid, note: "Initial payment" }] } } : {}),
      },
      include: { customer: true, items: { include: { glassItem: true } } },
    });

    for (const item of q.items) {
      await prisma.glassItem.update({ where: { id: item.glassItemId }, data: { quantity: { decrement: item.quantity } } });
      await logStockMovement({ glassItemId: item.glassItemId, type: "sale", quantity: -item.quantity, reference: invNumber, note: `Sold via ${invNumber} (from ${q.number})` });
      await checkLowStock(item.glassItemId);
    }

    await prisma.quotation.update({ where: { id }, data: { status: "converted", convertedInvoiceId: invoice.id } });

    await logAudit({ action: "create", entity: "invoice", entityId: invoice.id, after: { number: invNumber, fromQuotation: q.number }, userId: session?.id });

    return NextResponse.json(invoice, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Conversion failed" }, { status: 500 });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();

    const q = await prisma.quotation.findUnique({ where: { id } });
    if (!q) return NextResponse.json({ error: "Not found" }, { status: 404 });

    await prisma.quotationItem.deleteMany({ where: { quotationId: id } });
    await prisma.quotation.delete({ where: { id } });

    await logAudit({ action: "delete", entity: "quotation", entityId: id, before: { number: q.number }, userId: session?.id });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Delete failed" }, { status: 500 });
  }
}
