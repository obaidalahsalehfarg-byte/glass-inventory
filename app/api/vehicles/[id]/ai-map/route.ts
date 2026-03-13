import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateGlassMap, getCarImageUrl } from "@/lib/ai-glass-map";

// POST /api/vehicles/[id]/ai-map — generate AI glass map config for vehicle
export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const vehicle = await prisma.vehicle.findUnique({ where: { id } });
    if (!vehicle) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Generate AI glass map
    const config = generateGlassMap(vehicle.make, vehicle.model, vehicle.bodyStyle);
    const imageUrl = getCarImageUrl(vehicle.make, vehicle.model, vehicle.yearFrom);

    // Save to vehicle
    const updated = await prisma.vehicle.update({
      where: { id },
      data: {
        glassMapConfig: JSON.stringify(config),
        imageUrl,
      },
      include: { glass: { include: { glassItem: true } } },
    });

    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "AI map generation failed" }, { status: 500 });
  }
}
