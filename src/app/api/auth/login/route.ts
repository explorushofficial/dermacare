import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const raw = (await request.json().catch(() => ({}))) as { role?: string };
    if (raw.role === "patient") {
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
  } catch {
    // Ignore parse error and fall through to 410
  }

  return NextResponse.json(
    {
      error: {
        code: "DEMO_LOGIN_DISABLED",
        message:
          "Demo staff login has been disabled. Sign in with Firebase Authentication via /api/auth/session.",
      },
    },
    { status: 410 }
  );
}
