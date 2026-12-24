import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  confirmUnavailabilityAndReschedule,
  getAvailableAlternativeSlotsForProposal,
  listReschedulingDataForActor,
  previewUnavailabilityImpact,
  receptionistProposeNewSlot,
  ReceptionistProposeSchema,
  receptionistResolveProposal,
  ReceptionistResolveSchema,
  respondToReschedulingProposal,
  RespondProposalSchema,
  restoreDoctorAvailability,
  UnavailabilityActionSchema,
} from "@/lib/repositories/smart-reschedule";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import {
  requireSchedulingActor,
  requireSchedulingPermission,
} from "@/lib/scheduling/auth";

const PostActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("preview"),
    payload: UnavailabilityActionSchema,
  }),
  z.object({
    action: z.literal("confirm"),
    payload: UnavailabilityActionSchema,
  }),
  z.object({
    action: z.literal("restore"),
    payload: z.object({
      doctorId: z.string().min(1),
      leaveId: z.string().min(1),
    }),
  }),
]);

const PatchActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("respond"),
    payload: RespondProposalSchema,
  }),
  z.object({
    action: z.literal("receptionist_propose"),
    payload: ReceptionistProposeSchema,
  }),
  z.object({
    action: z.literal("receptionist_resolve"),
    payload: ReceptionistResolveSchema,
  }),
]);

export async function GET(req: NextRequest) {
  await connection();
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "appointment:view");

    const sp = req.nextUrl.searchParams;
    const action = sp.get("action");
    if (action === "alternatives") {
      const proposalId = sp.get("proposalId") || "";
      const dateYmd = sp.get("date") || "";
      const data = await getAvailableAlternativeSlotsForProposal(
        actor,
        proposalId,
        dateYmd
      );
      return NextResponse.json({ data });
    }

    const data = await listReschedulingDataForActor(actor);
    return NextResponse.json({ data });
  } catch (err) {
    return handleSchedulingError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "availability:leave_manage");

    const body = PostActionSchema.parse(await req.json());
    if (body.action === "preview") {
      const preview = await previewUnavailabilityImpact(actor, body.payload);
      return NextResponse.json({ data: preview });
    }
    if (body.action === "confirm") {
      const result = await confirmUnavailabilityAndReschedule(actor, body.payload);
      return NextResponse.json(
        { data: result },
        { status: result.deduplicated ? 200 : 201 }
      );
    }
    const restored = await restoreDoctorAvailability(
      actor,
      body.payload.doctorId,
      body.payload.leaveId
    );
    return NextResponse.json({ data: restored });
  } catch (err) {
    return handleSchedulingError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireSchedulingActor(req);
    const body = PatchActionSchema.parse(await req.json());

    if (body.action === "respond") {
      requireSchedulingPermission(actor, "appointment:reschedule");
      const result = await respondToReschedulingProposal(actor, body.payload);
      return NextResponse.json({ data: result });
    }
    if (body.action === "receptionist_propose") {
      requireSchedulingPermission(actor, "appointment:reschedule");
      const result = await receptionistProposeNewSlot(actor, body.payload);
      return NextResponse.json({ data: result });
    }
    requireSchedulingPermission(actor, "appointment:reschedule");
    const result = await receptionistResolveProposal(actor, body.payload);
    return NextResponse.json({ data: result });
  } catch (err) {
    return handleSchedulingError(err);
  }
}
