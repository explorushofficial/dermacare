/**
 * Seeds test data strictly against the local Firebase Emulator Suite.
 * Refuses to run unless FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST are set.
 */
import { SINGLE_CLINIC_ID } from "../src/lib/clinic-roles";
import { getAdminAuth, getAdminDb } from "../src/lib/firebase/admin";
import { COLLECTIONS, nowIso } from "../src/lib/firebase/firestore";

async function main() {
  if (
    !process.env.FIRESTORE_EMULATOR_HOST ||
    !process.env.FIREBASE_AUTH_EMULATOR_HOST
  ) {
    console.error(
      "Blocked: scripts/seed-emulator.ts runs ONLY when FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST are set."
    );
    process.exit(1);
  }

  const clinicId = process.env.CLINIC_ID || SINGLE_CLINIC_ID;
  const auth = getAdminAuth();
  const db = getAdminDb();
  const now = nowIso();

  async function ensureUser(params: {
    uid: string;
    email: string;
    password: string;
    displayName: string;
    role: "dermatologist" | "receptionist" | "clinic_admin" | "patient";
    patientId?: string;
  }) {
    try {
      await auth.getUser(params.uid);
    } catch {
      await auth.createUser({
        uid: params.uid,
        email: params.email,
        password: params.password,
        displayName: params.displayName,
        emailVerified: true,
      });
    }
    await auth.setCustomUserClaims(params.uid, {
      clinicId,
      role: params.role,
      ...(params.patientId ? { patientId: params.patientId } : {}),
    });
    await db
      .collection(COLLECTIONS.clinicMemberships)
      .doc(`${params.uid}__${clinicId}`)
      .set({
        userId: params.uid,
        clinicId,
        branchIds: ["indiranagar-main"],
        role: params.role,
        displayName: params.displayName,
        email: params.email,
        ...(params.patientId ? { patientId: params.patientId } : {}),
        status: "active",
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
  }

  await db.collection(COLLECTIONS.clinics).doc(clinicId).set({
    name: "Dermacare Skin & Hair Clinic",
    slug: clinicId,
    phone: "+91 80 4123 8890",
    email: "care@dermacare.example.in",
    timezone: "Asia/Kolkata",
    status: "active",
    isDemo: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  await ensureUser({
    uid: "emu_doc_meera",
    email: "dr.meera@dermacare.local",
    password: "Password123!",
    displayName: "Dr. Meera Patil",
    role: "dermatologist",
  });
  await ensureUser({
    uid: "emu_patient_kavya",
    email: "kavya@dermacare.local",
    password: "Password123!",
    displayName: "Kavya Nair",
    role: "patient",
    patientId: "emu_pat_1",
  });
  await ensureUser({
    uid: "emu_patient_other",
    email: "arjun@dermacare.local",
    password: "Password123!",
    displayName: "Arjun Menon",
    role: "patient",
    patientId: "emu_pat_2",
  });

  await db.collection(COLLECTIONS.patients).doc("emu_pat_1").set({
    clinicId,
    branchId: "indiranagar-main",
    patientCode: "PT-2026-000001",
    fullName: "Kavya Nair",
    age: 26,
    gender: "Female",
    mobile: "+91 98450 21904",
    email: "kavya@dermacare.local",
    assignedDoctorId: "emu_doc_meera",
    assignedDoctorName: "Dr. Meera Patil",
    allergies: ["Sulfa drugs"],
    triggers: [],
    communicationConsent: true,
    marketingConsent: false,
    userId: "emu_patient_kavya",
    status: "Active",
    isDemo: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  await db.collection(COLLECTIONS.prescriptions).doc("emu_rx_1").set({
    clinicId,
    patientId: "emu_pat_1",
    patientName: "Kavya Nair",
    doctorId: "emu_doc_meera",
    doctorName: "Dr. Meera Patil",
    prescribedDate: now.slice(0, 10),
    items: [
      {
        medication: "Niacinamide 5% Barrier Serum",
        dosage: "3-4 drops",
        frequency: "Once daily AM",
        duration: "60 days",
      },
    ],
    treatmentInstructions: "Apply before sunscreen (emulator test fixture).",
    status: "issued",
    sharedWithPatient: true,
    sharedAt: now,
    isDemo: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  console.log("Emulator test fixtures seeded for", clinicId);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
