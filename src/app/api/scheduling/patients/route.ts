import { connection, NextRequest, NextResponse } from "next/server";
import { serializeDoc } from "@/lib/firebase/firestore";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import {
  requireSchedulingActor,
  requireSchedulingPermission,
} from "@/lib/scheduling/auth";
import {
  clinicSubcollection,
  ensureClinicSchedulingSeeded,
} from "@/lib/repositories/scheduling";
import type { PatientRecord } from "@/types/scheduling";

export async function GET(req: NextRequest) {
  await connection();
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "patient:read");
    await ensureClinicSchedulingSeeded(actor.clinicId);

    const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
    const snap = await clinicSubcollection(actor.clinicId, "patients").get();
    let patients = snap.docs.map((d) =>
      serializeDoc<PatientRecord>(d.id, d.data())
    );

    if (q) {
      patients = patients.filter(
        (p) =>
          p.fullName.toLowerCase().includes(q) ||
          p.mobile.toLowerCase().includes(q) ||
          p.patientCode.toLowerCase().includes(q)
      );
    }

    // Receptionist sees operational fields only; clinical history fields stripped
    const safe = patients.slice(0, 50).map((p) => ({
      id: p.id,
      patientCode: p.patientCode,
      fullName: p.fullName,
      mobile: p.mobile,
      email: p.email,
      dob: p.dob,
      gender: p.gender,
    }));

    return NextResponse.json({ data: { patients: safe } });
  } catch (err) {
    return handleSchedulingError(err);
  }
}
