import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: { purchaseOrders: { include: { items: { include: { glassItem: true } } }, orderBy: { createdAt: "desc" } } },
    });
    if (!supplier) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(supplier);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    const body = await req.json();

    const before = await prisma.supplier.findUnique({ where: { id } });
    if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const supplier = await prisma.supplier.update({
      where: { id },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.contactPerson !== undefined && { contactPerson: body.contactPerson }),
        ...(body.phone !== undefined && { phone: body.phone }),
        ...(body.email !== undefined && { email: body.email }),
        ...(body.address !== undefined && { address: body.address }),
        ...(body.country !== undefined && { country: body.country }),
        ...(body.paymentTerms !== undefined && { paymentTerms: body.paymentTerms }),
        ...(body.shippingCost !== undefined && { shippingCost: body.shippingCost }),
        ...(body.notes !== undefined && { notes: body.notes }),
      },
    });

    await logAudit({ action: "update", entity: "supplier", entityId: id, before: { name: before.name }, after: { name: supplier.name }, userId: session?.id });

    return NextResponse.json(supplier);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Update failed" }, { status: 500 });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();

    const supplier = await prisma.supplier.findUnique({ where: { id }, include: { _count: { select: { purchaseOrders: true } } } });
    if (!supplier) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (supplier._count.purchaseOrders > 0) {
      return NextResponse.json({ error: `Cannot delete — has ${supplier._count.purchaseOrders} purchase orders` }, { status: 409 });
    }

    await prisma.supplier.delete({ where: { id } });
    await logAudit({ action: "delete", entity: "supplier", entityId: id, before: { name: supplier.name }, userId: session?.id });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Delete failed" }, { status: 500 });
  }
}
