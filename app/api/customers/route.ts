import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";

export async function GET() {
  try {
    const customers = await prisma.customer.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { invoices: true } } },
    });
    return NextResponse.json(customers);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const { name, phone, address } = await req.json();
    if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });

    const customer = await prisma.customer.create({ data: { name, phone, address } });

    await logAudit({
      action: "create", entity: "customer", entityId: customer.id,
      after: { name, phone, address }, userId: session?.id,
    });

    return NextResponse.json(customer, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Create failed" }, { status: 500 });
  }
}
