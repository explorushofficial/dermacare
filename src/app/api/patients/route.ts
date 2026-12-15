import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  CreatePatientSchema,
  createPatientInClinic,
  listPatientsInClinic,
} from "@/lib/repositories/core";
import { canViewClinicalData, requirePermission } from "@/lib/rbac";
import type { Patient } from "@/types/domain";

function stripClinicalPatientFields(
  patient: Patient,
  allowClinical: boolean
): Partial<Patient> {
  if (allowClinical) return patient;
  const {
    allergies: _allergies,
    triggers: _triggers,
    medicalHistorySummary: _med,
    fitzpatrickType: _fitz,
    primaryConcern: _concern,
    ...demographics
  } = patient;
  void _allergies;
  void _triggers;
  void _med;
  void _fitz;
  void _concern;
  return demographics;
}

export async function GET(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "patient:read");

    const search = req.nextUrl.searchParams.get("q") ?? undefined;
    const limitParam = Number(req.nextUrl.searchParams.get("limit") ?? "50");
    const patients = await listPatientsInClinic(actor.clinicId, {
      search,
      limit: Number.isFinite(limitParam) ? limitParam : 50,
    });

    const allowClinical = canViewClinicalData(actor);
    return NextResponse.json({
      patients: patients.map((p) => stripClinicalPatientFields(p, allowClinical)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "patient:write");

    const body = CreatePatientSchema.parse(await req.json());
    const patient = await createPatientInClinic(actor, body);
    const allowClinical = canViewClinicalData(actor);
    return NextResponse.json(
      { patient: stripClinicalPatientFields(patient, allowClinical) },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
