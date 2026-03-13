import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";

export async function GET() {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, username: true, role: true, displayName: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json(users);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const { username, password, role, displayName } = await req.json();

    if (!username || !password || !displayName) {
      return NextResponse.json({ error: "Username, password, and display name required" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) return NextResponse.json({ error: "Username already taken" }, { status: 409 });

    const hash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { username, passwordHash: hash, role: role || "employee", displayName },
      select: { id: true, username: true, role: true, displayName: true, createdAt: true },
    });

    await logAudit({ action: "create", entity: "user", entityId: user.id, after: user, userId: session?.id });

    return NextResponse.json(user, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Create failed" }, { status: 500 });
  }
}
