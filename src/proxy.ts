import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/clinic-roles";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isDoctorProtected =
    pathname.startsWith("/doctor") && pathname !== "/doctor/login";
  const requiresStaffCookie =
    (pathname.startsWith("/clinic") && pathname !== "/clinic/login") ||
    isDoctorProtected ||
    pathname.startsWith("/appointments") ||
    pathname.startsWith("/consultations") ||
    pathname.startsWith("/patients") ||
    pathname.startsWith("/settings");

  if (requiresStaffCookie) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!token) {
      const loginUrl = new URL(
        isDoctorProtected ? "/doctor/login" : "/clinic/login",
        request.url
      );
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/clinic/:path*",
    "/doctor/:path*",
    "/appointments/:path*",
    "/consultations/:path*",
    "/patients/:path*",
    "/settings/:path*",
  ],
};
