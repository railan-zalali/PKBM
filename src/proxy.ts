import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  getRoleHomePath,
  verifySessionToken,
  type UserRole,
} from "@/lib/auth";

const ROLE_ROUTE_PREFIXES: Array<{ prefix: string; role: UserRole }> = [
  { prefix: "/siswa", role: "WARGA_BELAJAR" },
  { prefix: "/tutor", role: "TUTOR" },
  { prefix: "/admin", role: "ADMIN" },
  { prefix: "/kepala", role: "KEPALA_PKBM" },
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const matched = ROLE_ROUTE_PREFIXES.find(
    (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`),
  );

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);

  if (matched) {
    if (!session) {
      const loginUrl = new URL("/masuk", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (session.role !== matched.role) {
      return NextResponse.redirect(new URL(getRoleHomePath(session.role), request.url));
    }
  }

  if (pathname === "/masuk" && session) {
    return NextResponse.redirect(new URL(getRoleHomePath(session.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/siswa/:path*",
    "/tutor/:path*",
    "/admin/:path*",
    "/kepala/:path*",
    "/masuk",
  ],
};
