import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
  const { searchParams } = new URL(req.url);
  const glassItemId = searchParams.get("glassItemId") || "";
  const type = searchParams.get("type") || "";
  const page = parseInt(searchParams.get("page") || "1");
  const limit = 50;

  const where: any = {};
  if (glassItemId) where.glassItemId = glassItemId;
  if (type) where.type = type;

  const [movements, total] = await Promise.all([
    prisma.stockMovement.findMany({
      where, orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit, take: limit,
      include: { glassItem: { select: { partCode: true, description: true } } },
    }),
    prisma.stockMovement.count({ where }),
  ]);

  return NextResponse.json({ movements, total, pages: Math.ceil(total / limit) });
  } catch (e: any) {
    return NextResponse.json({ movements: [], total: 0, pages: 0, error: e.message }, { status: 500 });
  }
}
