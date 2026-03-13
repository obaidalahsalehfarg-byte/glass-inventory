import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
      include: { glass: { include: { glassItem: true } } },
    });
    if (!vehicle) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(vehicle);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    const body = await req.json();

    const vehicle = await prisma.vehicle.update({
      where: { id },
      data: {
        ...(body.make && { make: body.make }),
        ...(body.model && { model: body.model }),
        ...(body.yearFrom && { yearFrom: body.yearFrom }),
        ...(body.yearTo !== undefined && { yearTo: body.yearTo }),
        ...(body.bodyStyle !== undefined && { bodyStyle: body.bodyStyle }),
      },
      include: { glass: { include: { glassItem: true } } },
    });

    await logAudit({ action: "update", entity: "vehicle", entityId: id, after: { make: vehicle.make, model: vehicle.model }, userId: session?.id });

    return NextResponse.json(vehicle);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Update failed" }, { status: 500 });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();

    const vehicle = await prisma.vehicle.findUnique({ where: { id } });
    if (!vehicle) return NextResponse.json({ error: "Not found" }, { status: 404 });

    await prisma.vehicle.delete({ where: { id } });

    await logAudit({ action: "delete", entity: "vehicle", entityId: id, before: { make: vehicle.make, model: vehicle.model }, userId: session?.id });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Delete failed" }, { status: 500 });
  }
}
