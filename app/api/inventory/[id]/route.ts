import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit, logStockMovement } from "@/lib/audit";
import { checkLowStock } from "@/lib/notifications";
import { getSession } from "@/lib/auth";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const item = await prisma.glassItem.findUnique({
      where: { id },
      include: {
        vehicleGlass: { include: { vehicle: true } },
        stockMovements: { orderBy: { createdAt: "desc" }, take: 50 },
      },
    });
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const soldData = await prisma.invoiceItem.groupBy({
      by: ["glassItemId"], where: { glassItemId: id }, _sum: { quantity: true },
    });

    return NextResponse.json({ ...item, totalSold: soldData[0]?._sum.quantity || 0 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    const body = await req.json();

    const before = await prisma.glassItem.findUnique({ where: { id } });
    if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const data: any = {};
    const fields = ["partCode", "refCode", "description", "dimensions", "color", "costPrice", "totalCost", "quantity", "location", "glassType", "barcode", "lowStockThreshold"];
    for (const f of fields) {
      if (body[f] !== undefined) data[f] = body[f];
    }

    if (data.costPrice !== undefined && data.totalCost === undefined) {
      data.totalCost = data.costPrice + 4.5;
    }

    if (data.quantity !== undefined && data.quantity !== before.quantity) {
      const diff = data.quantity - before.quantity;
      await logStockMovement({
        glassItemId: id, type: "adjustment", quantity: diff,
        reference: "manual",
        note: body.adjustmentNote || `Manual adjustment: ${before.quantity} → ${data.quantity}`,
      });
    }

    const updated = await prisma.glassItem.update({ where: { id }, data });

    await logAudit({
      action: "update", entity: "glassItem", entityId: id,
      before: { partCode: before.partCode, quantity: before.quantity, costPrice: before.costPrice },
      after: { partCode: updated.partCode, quantity: updated.quantity, costPrice: updated.costPrice },
      userId: session?.id,
    });

    await checkLowStock(id);

    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Update failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    const force = new URL(req.url).searchParams.get("force") === "true";

    const item = await prisma.glassItem.findUnique({ where: { id } });
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (!force) {
      // Check all relations — warn user
      const linkedInvoices = await prisma.invoiceItem.count({ where: { glassItemId: id } });
      if (linkedInvoices > 0) {
        return NextResponse.json({ error: `Linked to ${linkedInvoices} invoice items. Use Force Delete to remove anyway.` }, { status: 409 });
      }
      const linkedReturns = await prisma.returnItem.count({ where: { glassItemId: id } });
      if (linkedReturns > 0) {
        return NextResponse.json({ error: `Linked to ${linkedReturns} return items. Use Force Delete to remove anyway.` }, { status: 409 });
      }
      const linkedQuotations = await prisma.quotationItem.count({ where: { glassItemId: id } });
      if (linkedQuotations > 0) {
        return NextResponse.json({ error: `Linked to ${linkedQuotations} quotation items. Use Force Delete to remove anyway.` }, { status: 409 });
      }
      const linkedPOs = await prisma.purchaseOrderItem.count({ where: { glassItemId: id } });
      if (linkedPOs > 0) {
        return NextResponse.json({ error: `Linked to ${linkedPOs} purchase order items. Use Force Delete to remove anyway.` }, { status: 409 });
      }
    } else {
      // Force delete — remove all linked records
      await prisma.invoiceItem.deleteMany({ where: { glassItemId: id } });
      await prisma.returnItem.deleteMany({ where: { glassItemId: id } });
      await prisma.quotationItem.deleteMany({ where: { glassItemId: id } });
      await prisma.purchaseOrderItem.deleteMany({ where: { glassItemId: id } });
    }

    await prisma.vehicleGlass.deleteMany({ where: { glassItemId: id } });
    await prisma.stockMovement.deleteMany({ where: { glassItemId: id } });
    await prisma.glassItem.delete({ where: { id } });

    await logAudit({
      action: "delete", entity: "glassItem", entityId: id,
      before: { partCode: item.partCode, description: item.description },
      userId: session?.id,
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Delete failed" }, { status: 500 });
  }
}
