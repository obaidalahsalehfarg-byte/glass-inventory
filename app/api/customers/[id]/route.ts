import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        invoices: {
          where: { status: "active" },
          include: { items: { include: { glassItem: true } }, payments: true },
          orderBy: { date: "desc" },
        },
        returns: { include: { items: { include: { glassItem: true } } }, orderBy: { createdAt: "desc" } },
      },
    });

    if (!customer) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const totalRevenue = customer.invoices.reduce((s, inv) => s + inv.totalAmount, 0);
    const totalPaid = customer.invoices.reduce((s, inv) => s + inv.paidAmount, 0);
    const totalBalance = totalRevenue - totalPaid;
    const totalCost = customer.invoices.reduce((s, inv) =>
      s + inv.items.reduce((ss, item) => ss + (item.glassItem?.totalCost || 0) * item.quantity, 0), 0
    );
    const totalProfit = totalRevenue - totalCost;
    const totalItems = customer.invoices.reduce((s, inv) => s + inv.items.reduce((ss, i) => ss + i.quantity, 0), 0);
    const totalReturns = customer.returns.reduce((s, r) => s + r.refundAmount, 0);

    const glassMap: Record<string, { description: string; qty: number; revenue: number }> = {};
    customer.invoices.forEach(inv => {
      inv.items.forEach(item => {
        const key = item.glassItemId;
        if (!glassMap[key]) glassMap[key] = { description: item.glassItem?.description || "—", qty: 0, revenue: 0 };
        glassMap[key].qty += item.quantity;
        glassMap[key].revenue += item.total;
      });
    });
    const topGlass = Object.values(glassMap).sort((a, b) => b.qty - a.qty).slice(0, 5);

    return NextResponse.json({
      ...customer,
      stats: { totalRevenue, totalPaid, totalBalance, totalCost, totalProfit, totalItems, totalInvoices: customer.invoices.length, totalReturns, topGlass },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    const { name, phone, address } = await req.json();

    const before = await prisma.customer.findUnique({ where: { id } });
    if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const customer = await prisma.customer.update({
      where: { id },
      data: { ...(name && { name }), ...(phone !== undefined && { phone }), ...(address !== undefined && { address }) },
    });

    await logAudit({
      action: "update", entity: "customer", entityId: id,
      before: { name: before.name, phone: before.phone, address: before.address },
      after: { name: customer.name, phone: customer.phone, address: customer.address },
      userId: session?.id,
    });

    return NextResponse.json(customer);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Update failed" }, { status: 500 });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();

    const customer = await prisma.customer.findUnique({ where: { id }, include: { _count: { select: { invoices: true } } } });
    if (!customer) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (customer._count.invoices > 0) {
      return NextResponse.json({ error: `Cannot delete — has ${customer._count.invoices} invoices. Delete or reassign invoices first.` }, { status: 409 });
    }

    await prisma.customer.delete({ where: { id } });

    await logAudit({
      action: "delete", entity: "customer", entityId: id,
      before: { name: customer.name }, userId: session?.id,
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Delete failed" }, { status: 500 });
  }
}
