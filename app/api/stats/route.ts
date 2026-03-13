import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const dateWhere: any = { status: "active" };
  if (from) dateWhere.date = { ...dateWhere.date, gte: new Date(from) };
  if (to) dateWhere.date = { ...dateWhere.date, lte: new Date(to + "T23:59:59") };

  const [totalItems, totalInvoices, monthlyRevenue, allTimeRevenue, topItems, lowStock, recentInvoices, totalReturns, overdueInvoices] = await Promise.all([
    prisma.glassItem.count(),
    prisma.invoice.count({ where: dateWhere }),
    prisma.invoice.aggregate({ where: { status: "active", createdAt: { gte: startOfMonth } }, _sum: { totalAmount: true } }),
    prisma.invoice.aggregate({ where: dateWhere, _sum: { totalAmount: true, paidAmount: true } }),
    prisma.invoiceItem.groupBy({
      by: ["glassItemId"],
      _sum: { quantity: true, total: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 10,
    }),
    prisma.glassItem.findMany({
      where: { quantity: { lte: 3, gte: 0 } },
      orderBy: { quantity: "asc" }, take: 10,
    }),
    prisma.invoice.findMany({
      where: { status: "active" },
      take: 5, orderBy: { createdAt: "desc" },
      include: { customer: true },
    }),
    prisma.return.aggregate({ where: { status: "completed" }, _sum: { refundAmount: true }, _count: true }),
    // Overdue: unpaid > 30 days
    prisma.invoice.findMany({
      where: {
        status: "active",
        date: { lte: new Date(Date.now() - 30 * 86400000) },
      },
      include: { customer: true },
    }),
  ]);

  const enrichedTop = await Promise.all(
    topItems.map(async (t) => {
      const item = await prisma.glassItem.findUnique({ where: { id: t.glassItemId } });
      return { ...t, item };
    })
  );

  // Filter overdue (paid < total)
  const overdue = overdueInvoices.filter(i => i.paidAmount < i.totalAmount);

  // Calculate total cost for profit
  const invoicesForProfit = await prisma.invoice.findMany({
    where: dateWhere,
    include: { items: { include: { glassItem: true } } },
  });
  const totalCost = invoicesForProfit.reduce((s, inv) =>
    s + inv.items.reduce((ss, i) => ss + (i.glassItem?.totalCost || 0) * i.quantity, 0), 0);
  const totalRevenue = allTimeRevenue._sum.totalAmount || 0;
  const totalPaid = allTimeRevenue._sum.paidAmount || 0;
  const totalProfit = totalRevenue - totalCost;

  // Monthly data for last 12 months
  const monthlyData: Record<string, { revenue: number; cost: number; count: number }> = {};
  for (let i = 11; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    const key = d.toLocaleString("default", { month: "short", year: "2-digit" });
    monthlyData[key] = { revenue: 0, cost: 0, count: 0 };
  }
  invoicesForProfit.forEach(inv => {
    const key = new Date(inv.date).toLocaleString("default", { month: "short", year: "2-digit" });
    if (key in monthlyData) {
      monthlyData[key].revenue += inv.totalAmount;
      monthlyData[key].cost += inv.items.reduce((s, i) => s + (i.glassItem?.totalCost || 0) * i.quantity, 0);
      monthlyData[key].count++;
    }
  });

  // Profit per glass type
  const profitByType: Record<string, { revenue: number; cost: number; count: number }> = {};
  invoicesForProfit.forEach(inv => {
    inv.items.forEach(item => {
      const type = item.glassItem?.glassType || "unknown";
      if (!profitByType[type]) profitByType[type] = { revenue: 0, cost: 0, count: 0 };
      profitByType[type].revenue += item.total;
      profitByType[type].cost += (item.glassItem?.totalCost || 0) * item.quantity;
      profitByType[type].count += item.quantity;
    });
  });

  // Customer revenue ranking
  const customerRev: Record<string, { name: string; total: number; paid: number; count: number }> = {};
  invoicesForProfit.forEach(inv => {
    const cid = inv.customerId;
    if (!customerRev[cid]) customerRev[cid] = { name: "", total: 0, paid: 0, count: 0 };
    customerRev[cid].total += inv.totalAmount;
    customerRev[cid].paid += inv.paidAmount;
    customerRev[cid].count++;
  });
  // Fill names
  const customerIds = Object.keys(customerRev);
  const customers = await prisma.customer.findMany({ where: { id: { in: customerIds } } });
  customers.forEach(c => { if (customerRev[c.id]) customerRev[c.id].name = c.name; });
  const topCustomers = Object.values(customerRev).sort((a, b) => b.total - a.total).slice(0, 10);

  // Accounts receivable aging
  const aging = { current: 0, days30: 0, days60: 0, days90plus: 0 };
  const now2 = Date.now();
  invoicesForProfit.forEach(inv => {
    const balance = inv.totalAmount - inv.paidAmount;
    if (balance <= 0) return;
    const daysOld = Math.floor((now2 - inv.date.getTime()) / 86400000);
    if (daysOld <= 30) aging.current += balance;
    else if (daysOld <= 60) aging.days30 += balance;
    else if (daysOld <= 90) aging.days60 += balance;
    else aging.days90plus += balance;
  });

  return NextResponse.json({
    totalItems,
    totalInvoices,
    monthlyRevenue: monthlyRevenue._sum.totalAmount || 0,
    totalRevenue,
    totalPaid,
    totalCost,
    totalProfit,
    totalBalance: totalRevenue - totalPaid,
    topItems: enrichedTop,
    lowStock,
    recentInvoices,
    totalReturns: { count: totalReturns._count, amount: totalReturns._sum.refundAmount || 0 },
    overdue,
    monthlyData,
    profitByType,
    topCustomers,
    aging,
  });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}
