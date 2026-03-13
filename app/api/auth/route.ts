import { NextRequest, NextResponse } from "next/server";
import { authenticate, createSessionToken, ensureAdminUser } from "@/lib/auth";
import { cookies } from "next/headers";

export async function POST(req: NextRequest) {
  try {
    await ensureAdminUser();
    const body = await req.json();
    const { username, password } = body;

    if (!password) {
      return NextResponse.json({ error: "Password is required" }, { status: 400 });
    }

    const user = await authenticate(username || "admin", password);
    if (!user) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const token = createSessionToken(user);
    const cookieStore = await cookies();
    cookieStore.set("session", token, { httpOnly: true, maxAge: 60 * 60 * 24 * 7, path: "/" });
    return NextResponse.json({ ok: true, user });
  } catch (err: any) {
    console.error("Auth error:", err);
    return NextResponse.json({ error: err?.message || "Authentication failed" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("session")?.value;
    if (!token) return NextResponse.json({ user: null });
    const parsed = JSON.parse(Buffer.from(token, "base64").toString());
    return NextResponse.json({ user: parsed });
  } catch {
    return NextResponse.json({ user: null });
  }
}

export async function DELETE() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete("session");
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
