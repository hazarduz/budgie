import { NextRequest, NextResponse } from "next/server";
import { decrypt } from "@/lib/session";

const PUBLIC_ROUTES = ["/login", "/api/health"];

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isPublicRoute = PUBLIC_ROUTES.includes(pathname);
  const isApiRoute = pathname.startsWith("/api/");

  if (isPublicRoute) {
    return NextResponse.next();
  }

  const cookie = req.cookies.get("budgie_session")?.value;
  const session = await decrypt(cookie);

  // For API routes, return JSON status codes rather than HTML redirects;
  // each handler also enforces full DB-backed session verification via dal.ts.
  if (isApiRoute) {
    if (!session?.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (
      (pathname.startsWith("/api/backup") || pathname.startsWith("/api/update")) &&
      session.role !== "ADMIN"
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.next();
  }

  if (!session?.userId) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (
    (pathname.startsWith("/settings/users") ||
      pathname.startsWith("/settings/backup") ||
      pathname.startsWith("/settings/updates")) &&
    session?.role !== "ADMIN"
  ) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico).*)"],
};
