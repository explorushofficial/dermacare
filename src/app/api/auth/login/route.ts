import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  type AuthRole,
} from "@/lib/clinic-auth";

const StaffRoleSchema = z.enum(["doctor", "receptionist", "clinicAdmin"]);
type StaffAuthRole = z.infer<typeof StaffRoleSchema>;

const LoginBodySchema = z.object({
  role: z.string(),
  email: z.string().email().optional(),
  password: z.string().optional(),
});

const ROLE_USERS: Record<
  StaffAuthRole,
  { uid: string; displayName: string; email: string }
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

    if (parsed.data.role === "patient") {
      return NextResponse.json(
        {
          error: {
            code: "PATIENT_FIREBASE_REQUIRED",
            message:
              "Patient login is separate and requires Firebase Authentication at /login.",
          },
        },
        { status: 403 }
      );
    }

    const staffRoleParsed = StaffRoleSchema.safeParse(parsed.data.role);
    if (!staffRoleParsed.success) {
      return NextResponse.json(
        { error: { code: "INVALID_ROLE", message: "Unsupported staff role" } },
        { status: 400 }
      );
    }

    const staffRole = staffRoleParsed.data;
    const baseUser = ROLE_USERS[staffRole];
    const token = createSessionToken({
      uid: baseUser.uid,
      role: staffRole as AuthRole,
      displayName: baseUser.displayName,
      email: parsed.data.email || baseUser.email,
    });

    const res = NextResponse.json({
      data: {
        role: staffRole,
        displayName: baseUser.displayName,
        email: parsed.data.email || baseUser.email,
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
