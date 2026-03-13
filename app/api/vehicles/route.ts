import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { generateGlassMap, getCarImageUrl } from "@/lib/ai-glass-map";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") || "";

    let vehicles;
    if (q) {
      const words = q.trim().split(/\s+/).filter(Boolean);
      const all = await prisma.vehicle.findMany({
        orderBy: [{ make: "asc" }, { model: "asc" }],
        include: { glass: { include: { glassItem: true } } },
      });
      vehicles = all.filter(v => {
        const searchable = `${v.make} ${v.model} ${v.bodyStyle || ""} ${v.yearFrom} ${v.yearTo || ""}`.toLowerCase();
        return words.every(w => searchable.includes(w.toLowerCase()));
      });
    } else {
      vehicles = await prisma.vehicle.findMany({
        orderBy: [{ make: "asc" }, { model: "asc" }],
        include: { glass: { include: { glassItem: true } } },
      });
    }

    return NextResponse.json(vehicles);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const body = await req.json();

    if (!body.make || !body.model || !body.yearFrom) {
      return NextResponse.json({ error: "Make, model, and year required" }, { status: 400 });
    }

    // 🤖 AI: Auto-generate glass map config + car image
    const glassMapConfig = generateGlassMap(body.make, body.model, body.bodyStyle || null);
    const imageUrl = getCarImageUrl(body.make, body.model, body.yearFrom);

    const vehicle = await prisma.vehicle.create({
      data: {
        make: body.make, model: body.model,
        yearFrom: body.yearFrom, yearTo: body.yearTo || null,
        bodyStyle: body.bodyStyle || null,
        glassMapConfig: JSON.stringify(glassMapConfig),
        imageUrl,
      },
      include: { glass: { include: { glassItem: true } } },
    });

    await logAudit({ action: "create", entity: "vehicle", entityId: vehicle.id, after: { make: body.make, model: body.model }, userId: session?.id });

    return NextResponse.json(vehicle, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Create failed" }, { status: 500 });
  }
}
