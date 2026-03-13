import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
  // Last 30 days daily breakdown
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const invoices = await prisma.invoice.findMany({
    where: { status: "active", date: { gte: thirtyDaysAgo } },
    select: { date: true, totalAmount: true, paidAmount: true, items: { select: { quantity: true, glassItem: { select: { totalCost: true } } } } },
  });

  // Build daily map
  const daily: Record<string, { revenue: number; cost: number; profit: number; count: number; items: number }> = {};
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().split("T")[0];
    daily[key] = { revenue: 0, cost: 0, profit: 0, count: 0, items: 0 };
  }

  invoices.forEach(inv => {
    const key = inv.date.toISOString().split("T")[0];
    if (daily[key]) {
      daily[key].revenue += inv.totalAmount;
      const cost = inv.items.reduce((s, i) => s + (i.glassItem?.totalCost || 0) * i.quantity, 0);
      daily[key].cost += cost;
      daily[key].profit += inv.totalAmount - cost;
      daily[key].count++;
      daily[key].items += inv.items.reduce((s, i) => s + i.quantity, 0);
    }
  });

  // Today vs yesterday
  const today = new Date().toISOString().split("T")[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
  const todaySales = daily[today] || { revenue: 0, count: 0 };
  const yesterdaySales = daily[yesterday] || { revenue: 0, count: 0 };
  const trend = yesterdaySales.revenue > 0
    ? ((todaySales.revenue - yesterdaySales.revenue) / yesterdaySales.revenue * 100)
    : todaySales.revenue > 0 ? 100 : 0;

  return NextResponse.json({
    daily: Object.entries(daily).map(([date, data]) => ({ date, ...data })),
    today: todaySales,
    yesterday: yesterdaySales,
    trend,
  });
  } catch (e: any) {
    return NextResponse.json({ error: e.message, daily: [], today: {}, yesterday: {}, trend: 0 }, { status: 500 });
  }
}
