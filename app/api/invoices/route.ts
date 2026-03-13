import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, logStockMovement } from "@/lib/audit";
import { checkLowStock } from "@/lib/notifications";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const q = searchParams.get("q") || "";
    const status = searchParams.get("status") || "";
    const from = searchParams.get("from") || "";
    const to = searchParams.get("to") || "";
    const payment = searchParams.get("payment") || "";

    const where: any = {};
    if (status) where.status = status;
    if (q) {
      where.OR = [
        { number: { contains: q } },
        { customer: { name: { contains: q } } },
        { notes: { contains: q } },
      ];
    }
    if (from) where.date = { ...where.date, gte: new Date(from) };
    if (to) where.date = { ...where.date, lte: new Date(to + "T23:59:59") };

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: { customer: true, items: { include: { glassItem: true } }, payments: true },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.invoice.count({ where }),
    ]);

    let filtered = invoices;
    if (payment === "paid") filtered = invoices.filter(i => i.paidAmount >= i.totalAmount);
    else if (payment === "unpaid") filtered = invoices.filter(i => i.paidAmount === 0);
    else if (payment === "partial") filtered = invoices.filter(i => i.paidAmount > 0 && i.paidAmount < i.totalAmount);

    return NextResponse.json({ invoices: filtered, total, pages: Math.ceil(total / limit) });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const body = await req.json();
    const { customerId, items, notes, date, paidAmount: initialPaid } = body;
    if (!customerId || !items?.length) {
      return NextResponse.json({ error: "Customer and items required" }, { status: 400 });
    }

    const count = await prisma.invoice.count();
    const number = `INV-${String(count + 1).padStart(5, "0")}`;

    const outOfStock: string[] = [];
    for (const item of items) {
      const glass = await prisma.glassItem.findUnique({ where: { id: item.glassItemId } });
      if (!glass) { outOfStock.push("Item not found"); continue; }
      if (glass.quantity < item.quantity) {
        outOfStock.push(`"${glass.description}" — requested ${item.quantity}, only ${glass.quantity} in stock`);
      }
    }
    if (outOfStock.length > 0) {
      return NextResponse.json({ error: "Out of stock", items: outOfStock }, { status: 409 });
    }

    const subtotal = items.reduce((s: number, i: any) => {
      const itemTotal = (parseFloat(i.salePrice) || 0) * (parseInt(i.quantity) || 1) * (1 - (parseFloat(i.discountPct) || 0) / 100);
      return s + itemTotal;
    }, 0);

    let afterDiscount = subtotal;
    if (body.discountType === "percent") afterDiscount = subtotal * (1 - (body.discountValue || 0) / 100);
    else if (body.discountType === "fixed") afterDiscount = subtotal - (body.discountValue || 0);

    const taxRate = 0;
    const taxAmount = 0;
    const totalAmount = afterDiscount;
    const paid = Math.min(initialPaid || 0, totalAmount);

    const invoice = await prisma.invoice.create({
      data: {
        number, customerId,
        date: date ? new Date(date) : new Date(),
        subtotal, discountType: body.discountType || null, discountValue: body.discountValue || 0,
        taxRate, taxAmount, totalAmount, paidAmount: paid,
        currency: body.currency || "USD", notes,
        items: {
          create: items.map((i: any) => ({
            glassItemId: i.glassItemId, quantity: parseInt(i.quantity) || 1,
            salePrice: parseFloat(i.salePrice) || 0, discountPct: parseFloat(i.discountPct) || 0,
            total: (parseFloat(i.salePrice) || 0) * (parseInt(i.quantity) || 1) * (1 - (parseFloat(i.discountPct) || 0) / 100),
          })),
        },
        ...(paid > 0 ? { payments: { create: [{ amount: paid, note: "Initial payment" }] } } : {}),
      },
      include: { customer: true, items: { include: { glassItem: true } } },
    });

    for (const item of items) {
      await prisma.glassItem.update({
        where: { id: item.glassItemId },
        data: { quantity: { decrement: item.quantity } },
      });
      await logStockMovement({
        glassItemId: item.glassItemId, type: "sale", quantity: -item.quantity,
        reference: number, note: `Sold ${item.quantity} via ${number}`,
      });
      await checkLowStock(item.glassItemId);
    }

    await logAudit({
      action: "create", entity: "invoice", entityId: invoice.id,
      after: { number, customerId, totalAmount, itemCount: items.length },
      userId: session?.id,
    });

    return NextResponse.json(invoice, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Create failed" }, { status: 500 });
  }
}
