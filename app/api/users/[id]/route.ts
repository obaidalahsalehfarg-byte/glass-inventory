import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    const { displayName, role, password } = await req.json();

    const before = await prisma.user.findUnique({ where: { id }, select: { id: true, displayName: true, role: true } });
    if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const data: any = {};
    if (displayName) data.displayName = displayName;
    if (role) data.role = role;
    if (password) data.passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, username: true, role: true, displayName: true, createdAt: true },
    });

    await logAudit({ action: "update", entity: "user", entityId: id, before, after: user, userId: session?.id });

    return NextResponse.json(user);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Update failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();

    if (session?.id === id) {
      return NextResponse.json({ error: "Cannot delete yourself" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Clear audit log references to this user before deleting
    await prisma.auditLog.updateMany({ where: { userId: id }, data: { userId: null } });

    await prisma.user.delete({ where: { id } });
    await logAudit({ action: "delete", entity: "user", entityId: id, before: { username: user.username, role: user.role }, userId: session?.id });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Delete failed" }, { status: 500 });
  }
}
