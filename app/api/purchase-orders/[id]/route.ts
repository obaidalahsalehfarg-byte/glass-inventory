import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, logStockMovement } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { getSession } from "@/lib/auth";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const po = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: { supplier: true, items: { include: { glassItem: true } } },
    });
    if (!po) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(po);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    const body = await req.json();

    const before = await prisma.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
    if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const data: any = {};
    if (body.status) data.status = body.status;
    if (body.notes !== undefined) data.notes = body.notes;
    if (body.expectedDate) data.expectedDate = new Date(body.expectedDate);

    if (body.status === "received" && before.status !== "received") {
      data.receivedDate = new Date();

      const items = await prisma.purchaseOrderItem.findMany({
        where: { purchaseOrderId: id }, include: { glassItem: true },
      });

      for (const item of items) {
        const recvQty = body.receivedQtys?.[item.id] ?? item.quantity;

        await prisma.purchaseOrderItem.update({
          where: { id: item.id }, data: { receivedQty: recvQty },
        });

        await prisma.glassItem.update({
          where: { id: item.glassItemId },
          data: { quantity: { increment: recvQty } },
        });

        await logStockMovement({
          glassItemId: item.glassItemId, type: "po_received", quantity: recvQty,
          reference: before.number, note: `Received ${recvQty} from ${before.number}`,
        });
      }

      await createNotification({
        type: "po_received",
        title: `PO Received: ${before.number}`,
        message: `Purchase order ${before.number} has been received and stock updated`,
        entityId: id,
      });
    }

    const po = await prisma.purchaseOrder.update({
      where: { id }, data,
      include: { supplier: true, items: { include: { glassItem: true } } },
    });

    await logAudit({
      action: "update", entity: "purchaseOrder", entityId: id,
      before: { status: before.status }, after: { status: po.status },
      userId: session?.id,
    });

    return NextResponse.json(po);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Update failed" }, { status: 500 });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();

    const po = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!po) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (po.status === "received") {
      return NextResponse.json({ error: "Cannot delete a received purchase order" }, { status: 400 });
    }

    await prisma.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: id } });
    await prisma.purchaseOrder.delete({ where: { id } });

    await logAudit({ action: "delete", entity: "purchaseOrder", entityId: id, before: { number: po.number }, userId: session?.id });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Delete failed" }, { status: 500 });
  }
}
