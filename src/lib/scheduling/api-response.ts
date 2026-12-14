import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { RbacError } from "@/lib/rbac";
import { SchedulingStateError } from "@/lib/scheduling/state-machine";

export function handleSchedulingError(err: unknown) {
  if (err instanceof RbacError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message } },
      { status: err.statusCode }
    );
  }
  if (err instanceof SchedulingStateError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message } },
      { status: err.statusCode }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: err.issues[0]?.message ?? "Invalid request input",
        },
      },
      { status: 400 }
    );
  }

  console.error("[Dermacare scheduling API error]:", err);
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message:
          err instanceof Error ? err.message : "Unexpected scheduling error",
      },
    },
    { status: 500 }
  );
}
