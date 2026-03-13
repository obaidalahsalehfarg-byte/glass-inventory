import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";

export async function GET() {
  try {
    const quotations = await prisma.quotation.findMany({
      include: { customer: true, items: { include: { glassItem: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(quotations);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const body = await req.json();

    if (!body.customerId || !body.items?.length) {
      return NextResponse.json({ error: "Customer and items required" }, { status: 400 });
    }

    const count = await prisma.quotation.count();
    const number = `QUO-${String(count + 1).padStart(5, "0")}`;

    const subtotal = body.items.reduce((s: number, i: any) => {
      const itemTotal = (parseFloat(i.salePrice) || 0) * (parseInt(i.quantity) || 1) * (1 - (parseFloat(i.discountPct) || 0) / 100);
      return s + itemTotal;
    }, 0);

    let afterDiscount = subtotal;
    if (body.discountType === "percent") afterDiscount = subtotal * (1 - (body.discountValue || 0) / 100);
    else if (body.discountType === "fixed") afterDiscount = subtotal - (body.discountValue || 0);

    const taxRate = 0;
    const taxAmount = 0;
    const totalAmount = afterDiscount;

    const quotation = await prisma.quotation.create({
      data: {
        number, customerId: body.customerId,
        date: body.date ? new Date(body.date) : new Date(),
        validUntil: body.validUntil ? new Date(body.validUntil) : null,
        subtotal, discountType: body.discountType || null, discountValue: body.discountValue || 0,
        taxRate, taxAmount, totalAmount,
        currency: body.currency || "USD", notes: body.notes, status: "draft",
        items: {
          create: body.items.map((i: any) => ({
            glassItemId: i.glassItemId, quantity: parseInt(i.quantity) || 1,
            salePrice: parseFloat(i.salePrice) || 0,
            discountPct: parseFloat(i.discountPct) || 0,
            total: (parseFloat(i.salePrice) || 0) * (parseInt(i.quantity) || 1) * (1 - (parseFloat(i.discountPct) || 0) / 100),
          })),
        },
      },
      include: { customer: true, items: { include: { glassItem: true } } },
    });

    await logAudit({ action: "create", entity: "quotation", entityId: quotation.id, after: { number, totalAmount }, userId: session?.id });

    return NextResponse.json(quotation, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Create failed" }, { status: 500 });
  }
}
