import { NextResponse } from "next/server";
import {
  ACTIVE_CLINIC_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from "@/lib/firebase/auth";

export async function POST() {
  const res = NextResponse.json({ data: { signedOut: true } });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  res.cookies.set(ACTIVE_CLINIC_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
