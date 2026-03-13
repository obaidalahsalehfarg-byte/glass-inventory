import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, logStockMovement } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { getSession } from "@/lib/auth";

export async function GET() {
  try {
    const returns = await prisma.return.findMany({
      include: { invoice: true, customer: true, items: { include: { glassItem: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(returns);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const body = await req.json();

    if (!body.invoiceId || !body.items?.length) {
      return NextResponse.json({ error: "Invoice and items required" }, { status: 400 });
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: body.invoiceId },
      include: { customer: true, items: true },
    });
    if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });

    for (const item of body.items) {
      const invoiceItem = invoice.items.find(i => i.glassItemId === item.glassItemId);
      if (!invoiceItem) {
        return NextResponse.json({ error: `Item not found in invoice` }, { status: 400 });
      }
      const alreadyReturned = await prisma.returnItem.aggregate({
        where: { glassItemId: item.glassItemId, return_: { invoiceId: body.invoiceId, status: "completed" } },
        _sum: { quantity: true },
      });
      const maxReturn = invoiceItem.quantity - (alreadyReturned._sum.quantity || 0);
      if (item.quantity > maxReturn) {
        return NextResponse.json({ error: `Can only return ${maxReturn} more of this item` }, { status: 400 });
      }
    }

    const count = await prisma.return.count();
    const number = `RET-${String(count + 1).padStart(5, "0")}`;
    const refundAmount = body.items.reduce((s: number, i: any) => s + i.refundPrice * i.quantity, 0);

    const ret = await prisma.return.create({
      data: {
        number, invoiceId: body.invoiceId, customerId: invoice.customerId,
        reason: body.reason || "other", refundType: body.refundType || "credit",
        refundAmount, notes: body.notes, status: "completed",
        items: {
          create: body.items.map((i: any) => ({
            glassItemId: i.glassItemId, quantity: i.quantity, refundPrice: i.refundPrice,
          })),
        },
      },
      include: { invoice: true, customer: true, items: { include: { glassItem: true } } },
    });

    for (const item of body.items) {
      await prisma.glassItem.update({
        where: { id: item.glassItemId },
        data: { quantity: { increment: item.quantity } },
      });
      await logStockMovement({
        glassItemId: item.glassItemId, type: "return", quantity: item.quantity,
        reference: number, note: `Returned ${item.quantity} from ${invoice.number}`,
      });
    }

    await createNotification({
      type: "return_created",
      title: `Return: ${number}`,
      message: `${invoice.customer.name} returned items from ${invoice.number} — refund $${refundAmount.toFixed(2)}`,
      entityId: ret.id,
    });

    await logAudit({
      action: "return", entity: "return", entityId: ret.id,
      after: { number, invoiceNumber: invoice.number, refundAmount, itemCount: body.items.length },
      userId: session?.id,
    });

    return NextResponse.json(ret, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Return failed" }, { status: 500 });
  }
}
