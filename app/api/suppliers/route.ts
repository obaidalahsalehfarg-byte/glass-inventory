import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";

export async function GET() {
  const suppliers = await prisma.supplier.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { purchaseOrders: true } } },
  });
  return NextResponse.json(suppliers);
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  const body = await req.json();

  if (!body.name) return NextResponse.json({ error: "Name required" }, { status: 400 });

  const supplier = await prisma.supplier.create({
    data: {
      name: body.name, contactPerson: body.contactPerson, phone: body.phone,
      email: body.email, address: body.address, country: body.country,
      paymentTerms: body.paymentTerms, shippingCost: body.shippingCost || 4.5, notes: body.notes,
    },
  });

  await logAudit({ action: "create", entity: "supplier", entityId: supplier.id, after: { name: supplier.name }, userId: session?.id });

  return NextResponse.json(supplier, { status: 201 });
}
