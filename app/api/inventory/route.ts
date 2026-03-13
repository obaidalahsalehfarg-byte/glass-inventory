import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const type = searchParams.get("type") || "";
  const sort = searchParams.get("sort") || "description";
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "50");
  const barcode = searchParams.get("barcode") || "";
  const vehicle = searchParams.get("vehicle") || "";
  const topSelling = searchParams.get("topSelling") === "true";

  // Distinct positions from VehicleGlass (real glass positions from vehicle map)
  if (searchParams.get("distinctPositions") === "true") {
    const rows = await prisma.vehicleGlass.findMany({ select: { position: true }, distinct: ["position"] });
    const positions = rows.map(r => r.position).filter(Boolean).sort();
    return NextResponse.json({ positions });
  }

  // Feature 3: barcode lookup
  if (barcode) {
    const item = await prisma.glassItem.findUnique({ where: { barcode }, include: { vehicleGlass: { include: { vehicle: true } } } });
    if (!item) return NextResponse.json({ items: [], total: 0, pages: 0 });
    const soldData = await prisma.invoiceItem.groupBy({ by: ["glassItemId"], where: { glassItemId: item.id }, _sum: { quantity: true } });
    return NextResponse.json({ items: [{ ...item, totalSold: soldData[0]?._sum.quantity || 0 }], total: 1, pages: 1 });
  }

  const position = searchParams.get("position") || "";
  const where: any = {};
  if (type) where.glassType = type;
  if (position) {
    const positions = position.split(",").map((p: string) => p.trim()).filter(Boolean);
    where.vehicleGlass = { some: { position: positions.length === 1 ? positions[0] : { in: positions } } };
  }
  if (q) where.OR = [
    { partCode: { contains: q } },
    { description: { contains: q } },
    { refCode: { contains: q } },
    { barcode: { contains: q } },
  ];

  // Feature 10: vehicle filter
  if (vehicle) {
    where.vehicleGlass = { some: { vehicle: { OR: [
      { make: { contains: vehicle } },
      { model: { contains: vehicle } },
    ] } } };
  }

  // Top selling items with stock > threshold (for reorder of high-demand items)
  if (topSelling) {
    const allItems = await prisma.glassItem.findMany({ where, include: { vehicleGlass: { include: { vehicle: true } } } });
    const soldData = await prisma.invoiceItem.groupBy({ by: ["glassItemId"], _sum: { quantity: true } });
    const soldMap: Record<string, number> = {};
    soldData.forEach(s => { soldMap[s.glassItemId] = s._sum.quantity || 0; });
    const enriched = allItems
      .map(item => ({ ...item, totalSold: soldMap[item.id] || 0 }))
      .filter(item => item.totalSold > 0 && item.quantity > (item.lowStockThreshold || 3))
      .sort((a, b) => b.totalSold - a.totalSold);
    const paged = enriched.slice((page - 1) * limit, page * limit);
    return NextResponse.json({ items: paged, total: enriched.length, pages: Math.ceil(enriched.length / limit) });
  }

  // Sales sort
  if (sort === "sales") {
    const [allItems, total] = await Promise.all([
      prisma.glassItem.findMany({ where, include: { vehicleGlass: { include: { vehicle: true } } } }),
      prisma.glassItem.count({ where }),
    ]);
    const soldData = await prisma.invoiceItem.groupBy({ by: ["glassItemId"], _sum: { quantity: true } });
    const soldMap: Record<string, number> = {};
    soldData.forEach(s => { soldMap[s.glassItemId] = s._sum.quantity || 0; });
    const enriched = allItems.map(item => ({ ...item, totalSold: soldMap[item.id] || 0 }))
      .filter(item => item.totalSold > 0).sort((a, b) => b.totalSold - a.totalSold);
    return NextResponse.json({ items: enriched, total: enriched.length, pages: 1 });
  }

  if (sort === "outofstock") where.quantity = { lte: 0 };

  const orderBy: any = sort === "lowstock" ? { quantity: "asc" } : { description: "asc" };

  const [rawItems, total] = await Promise.all([
    prisma.glassItem.findMany({
      where, skip: (page - 1) * limit, take: limit, orderBy,
      include: { vehicleGlass: { include: { vehicle: true } } },
    }),
    prisma.glassItem.count({ where }),
  ]);

  const soldData = await prisma.invoiceItem.groupBy({ by: ["glassItemId"], _sum: { quantity: true } });
  const soldMap: Record<string, number> = {};
  soldData.forEach(s => { soldMap[s.glassItemId] = s._sum.quantity || 0; });
  const items = rawItems.map(item => ({ ...item, totalSold: soldMap[item.id] || 0 }));

  return NextResponse.json({ items, total, pages: Math.ceil(total / limit) });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error", items: [], total: 0, pages: 0 }, { status: 500 });
  }
}
