import { NextRequest, NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Public paths
  if (pathname === "/" || pathname === "/api/auth" || pathname.startsWith("/invoice/") || pathname.startsWith("/pay/") || pathname.startsWith("/api/pay/") || pathname.startsWith("/api/whatsapp/webhook") || pathname.match(/^\/api\/invoices\/[^/]+\/share$/) || pathname.match(/^\/api\/invoices\/[^/]+\/pdf$/)) return NextResponse.next();

  // Protected paths
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/api/")) {
    const session = req.cookies.get("session")?.value;
    if (!session) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.redirect(new URL("/", req.url));
    }

    // Role-based: block employees from admin-only routes
    try {
      const parsed = JSON.parse(Buffer.from(session, "base64").toString());
      const role = parsed.role;

      // Employee restrictions
      if (role === "employee") {
        const adminOnlyPaths = [
          "/dashboard/reports",
          "/dashboard/import",
          "/dashboard/suppliers",
          "/dashboard/audit",
          "/dashboard/users",
          "/api/import",
          "/api/users",
          "/api/audit",
        ];
        if (adminOnlyPaths.some(p => pathname.startsWith(p))) {
          if (pathname.startsWith("/api/")) {
            return NextResponse.json({ error: "Admin access required" }, { status: 403 });
          }
          return NextResponse.redirect(new URL("/dashboard", req.url));
        }
      }
    } catch {
      // Invalid session
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Invalid session" }, { status: 401 });
      }
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/:path*"],
};
