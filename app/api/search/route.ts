import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
  const q = new URL(req.url).searchParams.get("q")?.trim() || "";
  if (q.length < 2) return NextResponse.json({ results: [] });

  const [glassItems, customers, invoices, vehicles] = await Promise.all([
    prisma.glassItem.findMany({
      where: { OR: [{ partCode: { contains: q } }, { description: { contains: q } }, { barcode: { contains: q } }] },
      take: 5, select: { id: true, partCode: true, description: true, quantity: true, glassType: true },
    }),
    prisma.customer.findMany({
      where: { OR: [{ name: { contains: q } }, { phone: { contains: q } }] },
      take: 5, select: { id: true, name: true, phone: true },
    }),
    prisma.invoice.findMany({
      where: { OR: [{ number: { contains: q } }, { customer: { name: { contains: q } } }], status: "active" },
      take: 5, select: { id: true, number: true, totalAmount: true, customer: { select: { name: true } } },
    }),
    prisma.vehicle.findMany({
      where: { OR: [{ make: { contains: q } }, { model: { contains: q } }] },
      take: 5, select: { id: true, make: true, model: true, yearFrom: true, yearTo: true },
    }),
  ]);

  const results = [
    ...glassItems.map(i => ({ type: "inventory", id: i.id, title: i.description, subtitle: `${i.partCode} · ${i.glassType} · qty: ${i.quantity}`, href: "/dashboard/inventory" })),
    ...customers.map(c => ({ type: "customer", id: c.id, title: c.name, subtitle: c.phone || "No phone", href: `/dashboard/customers/${c.id}` })),
    ...invoices.map(i => ({ type: "invoice", id: i.id, title: i.number, subtitle: `${i.customer.name} · $${i.totalAmount.toFixed(2)}`, href: `/dashboard/invoices/${i.id}` })),
    ...vehicles.map(v => ({ type: "vehicle", id: v.id, title: `${v.make} ${v.model}`, subtitle: `${v.yearFrom}${v.yearTo ? `–${v.yearTo}` : "+"}`, href: "/dashboard/vehicles" })),
  ];

  return NextResponse.json({ results });
  } catch (e: any) {
    return NextResponse.json({ results: [] }, { status: 500 });
  }
}
