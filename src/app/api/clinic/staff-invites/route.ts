import crypto from "node:crypto";
import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  COLLECTIONS,
  listClinicDocs,
  nowIso,
  serializeDoc,
} from "@/lib/firebase/firestore";
import { hasPermission, RbacError } from "@/lib/rbac";
import type { ClinicMembership } from "@/types/domain";

export interface StaffInviteRecord {
  id: string;
  clinicId: string;
  code: string;
  role: "dermatologist" | "receptionist" | "clinic_admin" | "therapist";
  email?: string;
  status: "active" | "used" | "revoked";
  createdById: string;
  createdByName: string;
  usedByUid?: string;
  usedAt?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

const CreateInviteSchema = z.object({
  role: z.enum(["receptionist", "therapist", "clinic_admin", "dermatologist"]),
  email: z.string().email().optional().or(z.literal("")),
});

function requireStaffAdmin(actor: Parameters<typeof hasPermission>[0] & { role: string }) {
  if (!hasPermission(actor, "clinic:manage") && actor.role !== "dermatologist") {
    throw new RbacError(
      "FORBIDDEN",
      "Only the lead dermatologist or clinic admin can manage staff invites",
      403
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requireStaffAdmin(actor);

    const [invites, memberships] = await Promise.all([
      listClinicDocs<StaffInviteRecord>(COLLECTIONS.staffInvites, actor.clinicId),
      listClinicDocs<ClinicMembership>(
        COLLECTIONS.clinicMemberships,
        actor.clinicId
      ),
    ]);

    const staff = memberships
      .filter((m) => m.role !== "patient" && m.status === "active")
      .sort((a, b) => a.displayName.localeCompare(b.displayName));

    return NextResponse.json({
      invites: invites.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      staff,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requireStaffAdmin(actor);

    const input = CreateInviteSchema.parse(await req.json());
    const code = `DC-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const now = nowIso();
    const db = getAdminDb();
    const docRef = db.collection(COLLECTIONS.staffInvites).doc();

    const invite: Omit<StaffInviteRecord, "id"> = {
      clinicId: actor.clinicId,
      code,
      role: input.role,
      email: input.email ? input.email.trim().toLowerCase() : undefined,
      status: "active",
      createdById: actor.userId,
      createdByName: actor.displayName,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await docRef.set(invite);

    await writeAuditLog({
      clinicId: actor.clinicId,
      actorId: actor.userId,
      actorName: actor.displayName,
      role: actor.role,
      action: "clinic.staff_invite_created",
      entityType: "StaffInvite",
      entityId: docRef.id,
      summary: `Generated ${input.role} invite code ${code}`,
    });

    return NextResponse.json(
      { invite: { id: docRef.id, ...invite } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requireStaffAdmin(actor);

    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      throw new DomainError("INVITE_ID_REQUIRED", "Invite id is required", 400);
    }

    const db = getAdminDb();
    const ref = db.collection(COLLECTIONS.staffInvites).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new DomainError("NOT_FOUND", "Invite not found", 404);
    }
    const existing = serializeDoc<StaffInviteRecord>(snap.id, snap.data() ?? {});
    if (existing.clinicId !== actor.clinicId) {
      throw new RbacError("FORBIDDEN", "Cross-tenant access denied", 403);
    }

    await ref.update({
      status: "revoked",
      updatedAt: nowIso(),
    });

    return NextResponse.json({ revoked: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
