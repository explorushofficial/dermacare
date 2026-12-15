import { connection, NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import { getAuthorizedPatientPrescription } from "@/lib/repositories/passport";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ prescriptionId: string }> }
) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    const { prescriptionId } = await context.params;
    const prescription = await getAuthorizedPatientPrescription(
      actor,
      prescriptionId
    );

    if (req.nextUrl.searchParams.get("download") === "1") {
      const lines = [
        "DERMACARE SKIN & HAIR CLINIC — PRESCRIPTION",
        `Doctor: ${prescription.doctorName}`,
        `Patient: ${prescription.patientName}`,
        `Date: ${prescription.prescribedDate}`,
        "",
        "MEDICATION / REGIMEN:",
        ...prescription.items.map(
          (item, i) =>
            `${i + 1}. ${item.medication}${item.strength ? ` (${item.strength})` : ""} — ${item.dosage}, ${item.frequency}, ${item.duration}${item.instructions ? ` (${item.instructions})` : ""}`
        ),
        "",
        `Instructions: ${prescription.treatmentInstructions}`,
        prescription.followUpAdvice
          ? `Follow-up: ${prescription.followUpAdvice}`
          : "",
      ].join("\n");

      return new NextResponse(lines, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="prescription-${prescription.prescribedDate}.txt"`,
          "Cache-Control": "private, no-store, max-age=0",
        },
      });
    }

    return NextResponse.json({ prescription });
  } catch (err) {
    return handleApiError(err);
  }
}
