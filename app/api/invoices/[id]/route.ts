import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, logStockMovement } from "@/lib/audit";
import { checkLowStock } from "@/lib/notifications";
import { getSession } from "@/lib/auth";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        items: { include: { glassItem: true } },
        payments: { orderBy: { createdAt: "asc" } },
        returns: { include: { items: { include: { glassItem: true } } } },
      },
    });
    if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(invoice);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    const body = await req.json();

    const before = await prisma.invoice.findUnique({
      where: { id },
      include: { items: { include: { glassItem: true } } },
    });
    if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const data: any = {};
    if (body.notes !== undefined) data.notes = body.notes;
    if (body.date) data.date = new Date(body.date);
    if (body.customerId) data.customerId = body.customerId;

    if (body.items) {
      for (const oldItem of before.items) {
        await prisma.glassItem.update({
          where: { id: oldItem.glassItemId },
          data: { quantity: { increment: oldItem.quantity } },
        });
        await logStockMovement({
          glassItemId: oldItem.glassItemId, type: "adjustment", quantity: oldItem.quantity,
          reference: before.number, note: `Stock restored (invoice edit): +${oldItem.quantity}`,
        });
      }

      const outOfStock: string[] = [];
      for (const item of body.items) {
        const glass = await prisma.glassItem.findUnique({ where: { id: item.glassItemId } });
        if (!glass) { outOfStock.push("Item not found"); continue; }
        if (glass.quantity < item.quantity) {
          for (const oldItem of before.items) {
            await prisma.glassItem.update({
              where: { id: oldItem.glassItemId },
              data: { quantity: { decrement: oldItem.quantity } },
            });
          }
          outOfStock.push(`"${glass.description}" — need ${item.quantity}, only ${glass.quantity} available`);
        }
      }
      if (outOfStock.length > 0) {
        return NextResponse.json({ error: "Out of stock", items: outOfStock }, { status: 409 });
      }

      await prisma.invoiceItem.deleteMany({ where: { invoiceId: id } });
      const totalAmount = body.items.reduce((sum: number, i: any) => sum + i.salePrice * i.quantity, 0);
      data.totalAmount = totalAmount;

      await prisma.invoiceItem.createMany({
        data: body.items.map((i: any) => ({
          invoiceId: id, glassItemId: i.glassItemId,
          quantity: i.quantity, salePrice: i.salePrice, total: i.salePrice * i.quantity,
        })),
      });

      for (const item of body.items) {
        await prisma.glassItem.update({
          where: { id: item.glassItemId },
          data: { quantity: { decrement: item.quantity } },
        });
        await logStockMovement({
          glassItemId: item.glassItemId, type: "sale", quantity: -item.quantity,
          reference: before.number, note: `Sold ${item.quantity} via ${before.number} (edited)`,
        });
        await checkLowStock(item.glassItemId);
      }
    }

    const updated = await prisma.invoice.update({
      where: { id }, data,
      include: { customer: true, items: { include: { glassItem: true } }, payments: true },
    });

    await logAudit({
      action: "update", entity: "invoice", entityId: id,
      before: { number: before.number, totalAmount: before.totalAmount },
      after: { number: updated.number, totalAmount: updated.totalAmount },
      userId: session?.id,
    });

    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Update failed" }, { status: 500 });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();

    const invoice = await prisma.invoice.findUnique({
      where: { id }, include: { items: true },
    });
    if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });

    for (const item of invoice.items) {
      await prisma.glassItem.update({
        where: { id: item.glassItemId },
        data: { quantity: { increment: item.quantity } },
      });
      await logStockMovement({
        glassItemId: item.glassItemId, type: "adjustment", quantity: item.quantity,
        reference: invoice.number, note: `Stock restored (invoice deleted): +${item.quantity}`,
      });
    }

    await prisma.invoice.update({
      where: { id },
      data: { status: "cancelled" },
    });

    await logAudit({
      action: "delete", entity: "invoice", entityId: id,
      before: { number: invoice.number, totalAmount: invoice.totalAmount },
      userId: session?.id,
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Delete failed" }, { status: 500 });
  }
}
