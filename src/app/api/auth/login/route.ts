import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  type AuthRole,
} from "@/lib/clinic-auth";

const LoginBodySchema = z.object({
  role: z.enum(["doctor", "receptionist", "clinicAdmin", "patient"]),
  email: z.string().email().optional(),
  password: z.string().optional(),
});

const ROLE_USERS: Record<
  AuthRole,
  { uid: string; displayName: string; email: string; patientId?: string }
> = {
  doctor: {
    uid: "staff_dr_meera_patil",
    displayName: "Dr. Meera Patil",
    email: "dr.meera@dermacare.in",
  },
  receptionist: {
    uid: "staff_anjali_rao",
    displayName: "Anjali Rao (Front Desk)",
    email: "reception@dermacare.in",
  },
  clinicAdmin: {
    uid: "staff_clinic_admin",
    displayName: "Raghavendra Iyer (Clinic Admin)",
    email: "admin@dermacare.in",
  },
  patient: {
    uid: "pat_user_kavya",
    displayName: "Kavya Nair",
    email: "kavya.nair@example.in",
    patientId: "pat_1",
  },
};

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = LoginBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "INVALID_INPUT", message: "Invalid login payload" } },
        { status: 400 }
      );
    }

    const baseUser = ROLE_USERS[parsed.data.role];
    const token = createSessionToken({
      uid: baseUser.uid,
      role: parsed.data.role,
      displayName: baseUser.displayName,
      email: parsed.data.email || baseUser.email,
      patientId: baseUser.patientId,
    });

    const res = NextResponse.json({
      data: {
        role: parsed.data.role,
        displayName: baseUser.displayName,
        email: parsed.data.email || baseUser.email,
        patientId: baseUser.patientId,
      },
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 8,
    });

    return res;
  } catch {
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Could not establish session" } },
      { status: 500 }
    );
  }
}
