import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { cookies } from "next/headers";

// Seed the admin user on first run
export async function ensureAdminUser() {
  const count = await prisma.user.count();
  if (count === 0) {
    const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || "admin1234", 10);
    await prisma.user.create({
      data: { username: "admin", passwordHash: hash, role: "admin", displayName: "Admin" },
    });
  }
}

export async function authenticate(username: string, password: string) {
  await ensureAdminUser();
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) return null;
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return null;
  return { id: user.id, username: user.username, role: user.role, displayName: user.displayName };
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session")?.value;
  if (!token) return null;
  try {
    const parsed = JSON.parse(Buffer.from(token, "base64").toString());
    // Verify user still exists
    const user = await prisma.user.findUnique({ where: { id: parsed.id } });
    if (!user) return null;
    return { id: user.id, username: user.username, role: user.role, displayName: user.displayName };
  } catch {
    return null;
  }
}

export function createSessionToken(user: { id: string; username: string; role: string; displayName: string }) {
  return Buffer.from(JSON.stringify(user)).toString("base64");
}

export function isAdmin(session: { role: string } | null) {
  return session?.role === "admin";
}
