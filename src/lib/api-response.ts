import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { AuthenticatedActor } from "@/lib/firebase/auth";
import { RbacError } from "@/lib/rbac";

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export function assertPatientScope(
  actor: AuthenticatedActor,
  patientId: string
): void {
  if (actor.role === "patient" && actor.patientId !== patientId) {
    throw new RbacError(
      "FORBIDDEN",
      "Patients can access only their own records",
      403
    );
  }
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof RbacError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message } },
      { status: err.statusCode }
    );
  }
  if (err instanceof DomainError) {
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
          message: err.issues[0]?.message ?? "Invalid request payload",
          issues: err.issues,
        },
      },
      { status: 400 }
    );
  }
  if (err instanceof Error) {
    if (
      err.message.includes("Cross-tenant") ||
      err.message.includes("Tenant isolation")
    ) {
      return NextResponse.json(
        { error: { code: "TENANT_FORBIDDEN", message: err.message } },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: err.message } },
      { status: 500 }
    );
  }
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "Unexpected server error" } },
    { status: 500 }
  );
}
