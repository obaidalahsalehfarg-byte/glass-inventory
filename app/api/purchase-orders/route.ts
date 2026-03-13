import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";

export async function GET() {
  try {
    const pos = await prisma.purchaseOrder.findMany({
      include: { supplier: true, items: { include: { glassItem: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(pos);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const body = await req.json();

    if (!body.supplierId || !body.items?.length) {
      return NextResponse.json({ error: "Supplier and items required" }, { status: 400 });
    }

    const count = await prisma.purchaseOrder.count();
    const number = `PO-${String(count + 1).padStart(5, "0")}`;
    const totalCost = body.items.reduce((s: number, i: any) => s + i.unitCost * i.quantity, 0);

    const po = await prisma.purchaseOrder.create({
      data: {
        number, supplierId: body.supplierId, status: body.status || "draft",
        orderDate: body.orderDate ? new Date(body.orderDate) : new Date(),
        expectedDate: body.expectedDate ? new Date(body.expectedDate) : null,
        totalCost, notes: body.notes,
        items: {
          create: body.items.map((i: any) => ({
            glassItemId: i.glassItemId, quantity: i.quantity, unitCost: i.unitCost,
          })),
        },
      },
      include: { supplier: true, items: { include: { glassItem: true } } },
    });

    await logAudit({ action: "create", entity: "purchaseOrder", entityId: po.id, after: { number, supplierId: body.supplierId, totalCost }, userId: session?.id });

    return NextResponse.json(po, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Create failed" }, { status: 500 });
  }
}
