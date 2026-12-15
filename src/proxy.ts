import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/clinic-roles";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  const isStaffProtected =
    (pathname.startsWith("/clinic") && pathname !== "/clinic/login") ||
    pathname.startsWith("/doctor") ||
    pathname.startsWith("/consultations");

  if (isStaffProtected && !token) {
    const loginUrl = new URL("/clinic/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/portal") && !token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/clinic/:path*",
    "/doctor/:path*",
    "/consultations/:path*",
    "/portal/:path*",
  ],
};
