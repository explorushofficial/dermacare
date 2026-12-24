import crypto from "node:crypto";
import { z } from "zod";
import { SINGLE_CLINIC_ID, SINGLE_CLINIC_NAME, CLINIC_DOCTOR, SINGLE_CLINIC_INFO } from "@/data/public-site";
import { writeAuditLog } from "@/lib/audit";
import { getIntegrationStatuses } from "@/lib/env";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS, nowIso, serializeDoc } from "@/lib/firebase/firestore";
import {
  assertCanAccessAppointment,
  mapAuthRoleToUserRole,
} from "@/lib/scheduling/auth";
import {
  buildDeterministicSlotKey,
  computeSlotsForDate,
  detectScheduleConflicts,
  intervalsOverlap,
  isLockBlockingInterval,
} from "@/lib/scheduling/availability";
import {
  assertValidAppointmentTransition,
  canCancelStatus,
  canRescheduleStatus,
  isSlotLockReleasedStatus,
  SchedulingStateError,
} from "@/lib/scheduling/state-machine";
import {
  addDaysToYmd,
  DEFAULT_CLINIC_TIMEZONE,
  formatDateInTz,
  formatTime12InTz,
  normalizeIndianMobile,
} from "@/lib/scheduling/timezone";
import type {
  AppNotification,
  AppointmentHistoryEntry,
  AppointmentRecord,
  AppointmentStatus,
  AppointmentTypeConfig,
  BookingLock,
  ClinicBranch,
  DoctorAvailability,
  DoctorLeave,
  PatientRecord,
  QueueEntry,
  ReminderJob,
  SchedulingActor,
  SchedulingDoctor,
  SchedulingSettings,
  WaitlistEntry,
} from "@/types/scheduling";

// ==========================================
// Clinic Subcollection Helpers
// ==========================================

export function clinicRoot(clinicId: string) {
  if (!clinicId) {
    throw new SchedulingStateError("TENANT_REQUIRED", "clinicId is required", 400);
  }
  return getAdminDb().collection(COLLECTIONS.clinics).doc(clinicId);
}

export function clinicSubcollection(clinicId: string, sub: string) {
  return clinicRoot(clinicId).collection(sub);
}

function stripUndefined<T extends object>(obj: T): T {
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    if (val !== undefined) {
      clean[key] = val;
    }
  }
  return clean as T;
}

// ==========================================
// Zod Validation Schemas
// ==========================================

export const PublicOrPatientBookSchema = z.object({
  clinicId: z.string().min(1).default(SINGLE_CLINIC_ID),
  branchId: z.string().min(1),
  doctorId: z.string().min(1),
  appointmentTypeId: z.string().min(1),
  consultationMode: z.enum(["In-clinic", "Online", "Walk-In"]).default("In-clinic"),
  startAtUtc: z.string().min(1),
  roomId: z.string().optional(),
  fullName: z.string().min(2).max(120),
  mobile: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal("")),
  dob: z.string().optional(),
  gender: z.enum(["Female", "Male", "Other", "Prefer not to say"]).optional(),
  bookingNotes: z.string().max(600).optional(),
  communicationConsent: z.boolean().default(false),
  policyAccepted: z.boolean().refine((v) => v === true, {
    message: "You must accept the clinic booking & cancellation policy.",
  }),
  idempotencyKey: z.string().min(6).max(120).optional(),
  isWalkIn: z.boolean().default(false),
  overrideConflict: z.boolean().default(false),
  overrideReason: z.string().max(300).optional(),
});

export const TransitionStatusSchema = z.object({
  appointmentId: z.string().min(1),
  nextStatus: z.enum([
    "Pending",
    "Confirmed",
    "Checked In",
    "In Consultation",
    "Completed",
    "Cancelled",
    "No Show",
  ]),
  reason: z.string().max(500).optional(),
  roomId: z.string().optional(),
});

export const RescheduleAppointmentSchema = z.object({
  appointmentId: z.string().min(1),
  newStartAtUtc: z.string().min(1),
  newBranchId: z.string().optional(),
  reason: z.string().max(500).optional(),
  roomId: z.string().optional(),
});

export const UpsertAvailabilitySchema = z.object({
  doctorId: z.string().min(1),
  branchId: z.string().min(1),
  slotIntervalMin: z.number().int().min(5).max(60).default(15),
  defaultDurationMin: z.number().int().min(10).max(120).default(30),
  bufferMin: z.number().int().min(0).max(30).default(5),
  advanceBookingDays: z.number().int().min(1).max(180).default(45),
  minBookingNoticeMin: z.number().int().min(0).max(2880).default(30),
  maxDailyAppointments: z.number().int().min(1).max(100).default(24),
  weeklyRules: z.array(
    z.object({
      dayOfWeek: z.number().int().min(0).max(6),
      enabled: z.boolean(),
      branchId: z.string().min(1),
      shifts: z.array(
        z.object({
          start: z.string().regex(/^\d{2}:\d{2}$/),
          end: z.string().regex(/^\d{2}:\d{2}$/),
        })
      ),
      breaks: z.array(
        z.object({
          label: z.string().min(1).max(60),
          start: z.string().regex(/^\d{2}:\d{2}$/),
          end: z.string().regex(/^\d{2}:\d{2}$/),
        })
      ),
    })
  ),
  acknowledgeConflicts: z.boolean().default(false),
});

export const CreateLeaveSchema = z.object({
  doctorId: z.string().min(1),
  branchId: z.string().optional(),
  type: z.enum([
    "full_day",
    "partial_day",
    "vacation",
    "emergency",
    "blocked_slot",
  ]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  reason: z.string().min(2).max(240),
  acknowledgeConflicts: z.boolean().default(false),
});

// ==========================================
// Default Clinic Bootstrap (Idempotent)
// ==========================================

const seededClinics = new Set<string>();

export async function ensureClinicSchedulingSeeded(
  clinicId = SINGLE_CLINIC_ID
): Promise<void> {
  if (seededClinics.has(clinicId)) return;

  const db = getAdminDb();
  const clinicDocRef = clinicRoot(clinicId);
  const settingsRef = clinicSubcollection(clinicId, "schedulingSettings").doc(
    "config"
  );
  const settingsSnap = await settingsRef.get();
  if (settingsSnap.exists) {
    seededClinics.add(clinicId);
    return;
  }

  const now = nowIso();
  const batch = db.batch();

  batch.set(
    clinicDocRef,
    {
      id: clinicId,
      name: SINGLE_CLINIC_NAME,
      timezone: DEFAULT_CLINIC_TIMEZONE,
      phone: SINGLE_CLINIC_INFO.phone,
      email: SINGLE_CLINIC_INFO.email,
      gstin: SINGLE_CLINIC_INFO.gstin,
      updatedAt: now,
    },
    { merge: true }
  );

  const indiranagar: ClinicBranch = {
    id: "branch_indiranagar",
    clinicId,
    name: "Indiranagar Main Clinic",
    address: SINGLE_CLINIC_INFO.address,
    city: "Bengaluru",
    phone: SINGLE_CLINIC_INFO.phone,
    timezone: DEFAULT_CLINIC_TIMEZONE,
    operatingHours: {
      start: "09:30",
      end: "19:30",
      openDays: [1, 2, 3, 4, 5, 6],
    },
    rooms: ["Consult Room 1", "Procedure Suite A"],
    active: true,
  };

  const kothrud: ClinicBranch = {
    id: "branch_kothrud",
    clinicId,
    name: "Kothrud Derm Studio",
    address: "Paud Road, Kothrud, Pune 411038",
    city: "Pune",
    phone: "+91 20 2546 7710",
    timezone: DEFAULT_CLINIC_TIMEZONE,
    operatingHours: {
      start: "10:00",
      end: "19:00",
      openDays: [1, 2, 3, 4, 5, 6],
    },
    rooms: ["Consult Room 2", "Procedure Suite B"],
    active: true,
  };

  batch.set(
    clinicSubcollection(clinicId, "branches").doc(indiranagar.id),
    indiranagar
  );
  batch.set(clinicSubcollection(clinicId, "branches").doc(kothrud.id), kothrud);

  const docMeera: SchedulingDoctor = {
    id: CLINIC_DOCTOR.id,
    clinicId,
    slug: CLINIC_DOCTOR.slug,
    displayName: CLINIC_DOCTOR.displayName,
    initials: CLINIC_DOCTOR.initials,
    qualifications: CLINIC_DOCTOR.qualifications,
    specializations: CLINIC_DOCTOR.specializations,
    registrationNo: CLINIC_DOCTOR.registrationNo,
    verificationStatus: CLINIC_DOCTOR.verificationStatus,
    branchIds: [indiranagar.id, kothrud.id],
    consultationModes: ["In-clinic", "Online"],
    feePaise: CLINIC_DOCTOR.feePaise,
    active: true,
  };

  const docRohan: SchedulingDoctor = {
    id: "doc_rohan_deshmukh",
    clinicId,
    slug: "dr-rohan-deshmukh",
    displayName: "Dr. Rohan Deshmukh",
    initials: "RD",
    qualifications: ["MBBS", "MD (Dermatology)"],
    specializations: ["Hair Loss & Scalp Care", "Acne & Acne Scars"],
    registrationNo: "MMC-74219",
    verificationStatus: "verified",
    branchIds: [indiranagar.id, kothrud.id],
    consultationModes: ["In-clinic", "Online"],
    feePaise: 75000,
    active: true,
  };

  batch.set(
    clinicSubcollection(clinicId, "doctors").doc(docMeera.id),
    docMeera
  );
  batch.set(
    clinicSubcollection(clinicId, "doctors").doc(docRohan.id),
    docRohan
  );

  const defaultTypes: AppointmentTypeConfig[] = [
    {
      id: "type_first_consult",
      clinicId,
      name: "First Consultation",
      description: "Comprehensive skin or hair evaluation with personalized treatment plan.",
      durationMin: 30,
      bufferAfterMin: 0,
      consultationModes: ["In-clinic", "Online"],
      pricePaise: 80000,
      preparationInstructions: "Avoid heavy makeup or active acids 4 hours before visit.",
      requiresRoom: false,
      eligibleDoctorIds: [docMeera.id, docRohan.id],
      branchIds: [indiranagar.id, kothrud.id],
      active: true,
      updatedAt: now,
    },
    {
      id: "type_followup",
      clinicId,
      name: "Follow-up Consultation",
      description: "Scheduled treatment response check and prescription adjustment.",
      durationMin: 15,
      bufferAfterMin: 0,
      consultationModes: ["In-clinic", "Online"],
      pricePaise: 50000,
      preparationInstructions: "Bring current skincare formulations or routine log.",
      requiresRoom: false,
      eligibleDoctorIds: [docMeera.id, docRohan.id],
      branchIds: [indiranagar.id, kothrud.id],
      active: true,
      updatedAt: now,
    },
    {
      id: "type_skin_treatment",
      clinicId,
      name: "Skin Treatment",
      description: "Doctor-supervised facial peel, barrier repair, or targeted skin therapy.",
      durationMin: 30,
      bufferAfterMin: 15,
      consultationModes: ["In-clinic"],
      pricePaise: 250000,
      preparationInstructions: "Discontinue retinoids 48 hours prior unless advised otherwise.",
      requiresRoom: true,
      eligibleDoctorIds: [docMeera.id],
      branchIds: [indiranagar.id, kothrud.id],
      active: true,
      updatedAt: now,
    },
    {
      id: "type_hair_consult",
      clinicId,
      name: "Hair Consultation",
      description: "Trichoscopy scalp assessment and hair density evaluation.",
      durationMin: 30,
      bufferAfterMin: 0,
      consultationModes: ["In-clinic", "Online"],
      pricePaise: 80000,
      preparationInstructions: "Wash scalp 24 hours prior; avoid hair fibers or oils on visit day.",
      requiresRoom: false,
      eligibleDoctorIds: [docMeera.id, docRohan.id],
      branchIds: [indiranagar.id, kothrud.id],
      active: true,
      updatedAt: now,
    },
    {
      id: "type_procedure",
      clinicId,
      name: "Procedure Appointment",
      description: "In-clinic dermatology procedure requiring dedicated procedure suite.",
      durationMin: 45,
      bufferAfterMin: 15,
      consultationModes: ["In-clinic"],
      pricePaise: 350000,
      preparationInstructions: "Arrive 15 minutes early for topical prep and consent review.",
      requiresRoom: true,
      eligibleDoctorIds: [docMeera.id, docRohan.id],
      branchIds: [indiranagar.id, kothrud.id],
      active: true,
      updatedAt: now,
    },
    {
      id: "type_review",
      clinicId,
      name: "Review Appointment",
      description: "Brief progress review and Skin Journey photo comparison.",
      durationMin: 15,
      bufferAfterMin: 0,
      consultationModes: ["In-clinic", "Online"],
      pricePaise: 40000,
      requiresRoom: false,
      eligibleDoctorIds: [docMeera.id, docRohan.id],
      branchIds: [indiranagar.id, kothrud.id],
      active: true,
      updatedAt: now,
    },
  ];

  for (const t of defaultTypes) {
    batch.set(clinicSubcollection(clinicId, "appointmentTypes").doc(t.id), t);
  }

  for (const doc of [docMeera, docRohan]) {
    for (const branchId of [indiranagar.id, kothrud.id]) {
      const availId = `${doc.id}__${branchId}`;
      const weeklyRules = [0, 1, 2, 3, 4, 5, 6].map((dow) => ({
        dayOfWeek: dow,
        enabled: dow !== 0,
        branchId,
        shifts:
          dow === 0
            ? []
            : [
                { start: "09:30", end: "13:00" },
                { start: "16:00", end: "19:30" },
              ],
        breaks:
          dow === 0
            ? []
            : [{ label: "Lunch Break", start: "13:00", end: "14:00" }],
      }));
      const avail: DoctorAvailability = {
        id: availId,
        clinicId,
        doctorId: doc.id,
        branchId,
        slotIntervalMin: 15,
        defaultDurationMin: 30,
        bufferMin: 0,
        advanceBookingDays: 45,
        minBookingNoticeMin: 30,
        maxDailyAppointments: 24,
        weeklyRules,
        updatedAt: now,
        updatedById: "system_seed",
      };
      batch.set(
        clinicSubcollection(clinicId, "doctors")
          .doc(doc.id)
          .collection("availability")
          .doc(availId),
        avail
      );
    }
  }

  const defaultSettings: SchedulingSettings = {
    id: "config",
    clinicId,
    cancellationWindowHours: 4,
    rescheduleWindowHours: 2,
    advanceBookingDays: 45,
    minBookingNoticeMin: 30,
    allowWalkInOverride: true,
    queueTokenPrefix: "DC",
    reminderIntervals: ["24h_before", "2h_before"],
    rooms: [
      {
        id: "room_101",
        name: "Consult Room 1",
        branchId: indiranagar.id,
        active: true,
      },
      {
        id: "room_suite_a",
        name: "Procedure Suite A",
        branchId: indiranagar.id,
        active: true,
      },
      {
        id: "room_201",
        name: "Consult Room 2",
        branchId: kothrud.id,
        active: true,
      },
      {
        id: "room_suite_b",
        name: "Procedure Suite B",
        branchId: kothrud.id,
        active: true,
      },
    ],
    updatedAt: now,
    updatedById: "system_seed",
  };
  batch.set(settingsRef, defaultSettings);

  await batch.commit();
  seededClinics.add(clinicId);
}

// ==========================================
// Catalog & Live Availability Queries
// ==========================================

export async function getSchedulingCatalog(clinicId = SINGLE_CLINIC_ID) {
  await ensureClinicSchedulingSeeded(clinicId);

  const [branchesSnap, doctorsSnap, typesSnap, settingsSnap] = await Promise.all([
    clinicSubcollection(clinicId, "branches").get(),
    clinicSubcollection(clinicId, "doctors").get(),
    clinicSubcollection(clinicId, "appointmentTypes").get(),
    clinicSubcollection(clinicId, "schedulingSettings").doc("config").get(),
  ]);

  const branches = branchesSnap.docs.map((d) =>
    serializeDoc<ClinicBranch>(d.id, d.data())
  );
  const doctors = doctorsSnap.docs.map((d) =>
    serializeDoc<SchedulingDoctor>(d.id, d.data())
  );
  const appointmentTypes = typesSnap.docs.map((d) =>
    serializeDoc<AppointmentTypeConfig>(d.id, d.data())
  );
  const settings = serializeDoc<SchedulingSettings>(
    settingsSnap.id,
    settingsSnap.data() ?? {}
  );

  return {
    clinic: {
      id: clinicId,
      name: SINGLE_CLINIC_NAME,
      timezone: DEFAULT_CLINIC_TIMEZONE,
    },
    branches: branches.filter((b) => b.active),
    allBranches: branches,
    doctors: doctors.filter((d) => d.active),
    allDoctors: doctors,
    appointmentTypes: appointmentTypes.filter((t) => t.active),
    allAppointmentTypes: appointmentTypes,
    settings,
  };
}

export async function getDoctorAvailabilityAndLeaves(
  clinicId: string,
  doctorId: string,
  branchId: string
): Promise<{
  availability: DoctorAvailability;
  leaves: DoctorLeave[];
}> {
  await ensureClinicSchedulingSeeded(clinicId);

  const docRef = clinicSubcollection(clinicId, "doctors").doc(doctorId);
  const availRef = docRef.collection("availability").doc(`${doctorId}__${branchId}`);
  const [availSnap, leavesSnap] = await Promise.all([
    availRef.get(),
    docRef.collection("leave").where("active", "==", true).get(),
  ]);

  let availability: DoctorAvailability;
  if (availSnap.exists) {
    availability = serializeDoc<DoctorAvailability>(
      availSnap.id,
      availSnap.data() ?? {}
    );
  } else {
    const anySnap = await docRef.collection("availability").limit(1).get();
    if (anySnap.empty) {
      throw new SchedulingStateError(
        "AVAILABILITY_NOT_CONFIGURED",
        "Doctor availability is not configured for this clinic.",
        404
      );
    }
    availability = serializeDoc<DoctorAvailability>(
      anySnap.docs[0]!.id,
      anySnap.docs[0]!.data()
    );
  }

  const leaves = leavesSnap.docs.map((d) =>
    serializeDoc<DoctorLeave>(d.id, d.data())
  );

  return { availability, leaves };
}

export async function computeLiveAvailability(params: {
  clinicId: string;
  branchId: string;
  doctorId: string;
  appointmentTypeId: string;
  dateYmd: string;
  days?: number;
  roomId?: string;
}) {
  await ensureClinicSchedulingSeeded(params.clinicId);
  const [branchSnap, typeSnap, locksSnap, availData] = await Promise.all([
    clinicSubcollection(params.clinicId, "branches").doc(params.branchId).get(),
    clinicSubcollection(params.clinicId, "appointmentTypes")
      .doc(params.appointmentTypeId)
      .get(),
    clinicSubcollection(params.clinicId, "bookingLocks")
      .where("doctorId", "==", params.doctorId)
      .get(),
    getDoctorAvailabilityAndLeaves(
      params.clinicId,
      params.doctorId,
      params.branchId
    ),
  ]);

  if (!branchSnap.exists) {
    throw new SchedulingStateError("NOT_FOUND", "Branch not found", 404);
  }
  if (!typeSnap.exists) {
    throw new SchedulingStateError("NOT_FOUND", "Appointment type not found", 404);
  }

  const branch = serializeDoc<ClinicBranch>(branchSnap.id, branchSnap.data() ?? {});
  const appointmentType = serializeDoc<AppointmentTypeConfig>(
    typeSnap.id,
    typeSnap.data() ?? {}
  );
  const nowUtc = new Date();
  const nowMs = nowUtc.getTime();
  const locks = locksSnap.docs
    .map((d) => serializeDoc<BookingLock>(d.id, d.data()))
    .filter((l) => {
      if (l.status === "released") return false;
      if (l.status === "hold" && l.expiresAt && new Date(l.expiresAt).getTime() <= nowMs) {
        return false;
      }
      return l.branchId === params.branchId;
    });

  const requestedDays = Math.min(Math.max(params.days ?? 1, 1), 35);
  const daysResults = [];
  for (let i = 0; i < requestedDays; i++) {
    const dYmd = addDaysToYmd(params.dateYmd, i);
    const computed = computeSlotsForDate({
      clinicId: params.clinicId,
      branch,
      doctorId: params.doctorId,
      availability: availData.availability,
      appointmentType,
      leaves: availData.leaves,
      activeLocksOrAppointments: locks,
      dateYmd: dYmd,
      nowUtc,
      roomId: params.roomId,
    });
    daysResults.push({
      dateYmd: dYmd,
      dayStatus: computed.dayStatus,
      availableCount: computed.slots.filter((s) => s.available).length,
      slots: computed.slots,
    });
  }

  return {
    clinicId: params.clinicId,
    branch,
    appointmentType,
    doctorId: params.doctorId,
    timezone: branch.timezone || DEFAULT_CLINIC_TIMEZONE,
    days: daysResults,
  };
}

// ==========================================
// Atomic Patient Lookup & Code Sequence
// ==========================================

async function findOrPreparePatient(
  tx: FirebaseFirestore.Transaction,
  clinicId: string,
  input: {
    patientId?: string;
    fullName: string;
    mobile: string;
    email?: string;
    dob?: string;
    gender?: "Female" | "Male" | "Other" | "Prefer not to say";
    doctorId: string;
    doctorName: string;
    communicationConsent: boolean;
    userId?: string;
  },
  now: string
): Promise<{
  patient: PatientRecord;
  isNewPatient: boolean;
  commitWrite: () => void;
}> {
  const patientsCol = clinicSubcollection(clinicId, "patients");
  const normalizedMobile = normalizeIndianMobile(input.mobile);
  if (normalizedMobile.length < 10) {
    throw new SchedulingStateError(
      "INVALID_MOBILE",
      "Please enter a valid 10-digit Indian mobile number.",
      400
    );
  }

  // Prefer explicit patientId when logged in as patient or chosen by receptionist
  if (input.patientId) {
    const pSnap = await tx.get(patientsCol.doc(input.patientId));
    if (pSnap.exists) {
      const existing = serializeDoc<PatientRecord>(pSnap.id, pSnap.data() ?? {});
      const pendingPatch: Partial<PatientRecord> | null =
        input.communicationConsent && !existing.communicationConsent
          ? { communicationConsent: true, updatedAt: now }
          : null;
      if (pendingPatch) {
        existing.communicationConsent = true;
      }
      return {
        patient: existing,
        isNewPatient: false,
        commitWrite: () => {
          if (pendingPatch) tx.update(pSnap.ref, pendingPatch);
        },
      };
    }
  }

  // Deduplicate by normalizedMobile + matching fullName inside clinic
  // so family members sharing a phone number (e.g. Yash vs Bhargav) are not overwritten.
  const dupSnap = await tx.get(
    patientsCol.where("normalizedMobile", "==", normalizedMobile).limit(10)
  );
  const targetNameLower = input.fullName.trim().toLowerCase();
  const matchingDoc = dupSnap.docs.find((d) => {
    const data = d.data() as { fullName?: string };
    return (data.fullName ?? "").trim().toLowerCase() === targetNameLower;
  });
  if (matchingDoc) {
    const existing = serializeDoc<PatientRecord>(
      matchingDoc.id,
      matchingDoc.data()
    );
    const patch: Partial<PatientRecord> = { updatedAt: now };
    if (input.email && !existing.email) patch.email = input.email;
    if (input.userId && !existing.userId) patch.userId = input.userId;
    if (input.communicationConsent && !existing.communicationConsent) {
      patch.communicationConsent = true;
      existing.communicationConsent = true;
    }
    return {
      patient: { ...existing, ...patch },
      isNewPatient: false,
      commitWrite: () => {
        tx.update(matchingDoc.ref, patch);
      },
    };
  }

  const seqRef = clinicSubcollection(clinicId, "sequences").doc("patient_code");
  const seqSnap = await tx.get(seqRef);
  const nextVal = (seqSnap.exists ? Number(seqSnap.data()?.value ?? 0) : 0) + 1;
  const year = new Date().getUTCFullYear();
  const patientCode = `PT-${year}-${String(nextVal).padStart(6, "0")}`;

  const newPatientRef = input.patientId
    ? patientsCol.doc(input.patientId)
    : patientsCol.doc();

  const patient: PatientRecord = stripUndefined<PatientRecord>({
    id: newPatientRef.id,
    clinicId,
    patientCode,
    fullName: input.fullName.trim(),
    mobile: input.mobile.trim(),
    normalizedMobile,
    email: input.email ? input.email.trim().toLowerCase() : undefined,
    dob: input.dob || undefined,
    gender: input.gender || undefined,
    assignedDoctorId: input.doctorId,
    assignedDoctorName: input.doctorName,
    allergies: [],
    communicationConsent: input.communicationConsent,
    userId: input.userId,
    status: "Active",
    createdAt: now,
    updatedAt: now,
  });

  return {
    patient,
    isNewPatient: true,
    commitWrite: () => {
      tx.set(seqRef, { value: nextVal, updatedAt: now }, { merge: true });
      tx.set(newPatientRef, patient);
    },
  };
}

function createReminderDocsForAppointment(params: {
  clinicId: string;
  appointment: AppointmentRecord;
  patient: PatientRecord;
  intervals: Array<"24h_before" | "2h_before">;
  now: string;
}): ReminderJob[] {
  const integrations = getIntegrationStatuses();
  const providerConnected = integrations.some(
    (i) =>
      (i.key === "whatsapp" || i.key === "email" || i.key === "sms") &&
      i.connected
  );

  const startMs = new Date(params.appointment.startAt).getTime();
  const jobs: ReminderJob[] = [];

  for (const interval of params.intervals) {
    const offsetMs = interval === "24h_before" ? 24 * 3_600_000 : 2 * 3_600_000;
    const schedIso = new Date(startMs - offsetMs).toISOString();
    const id = `${params.appointment.id}__${interval}`;
    jobs.push({
      id,
      clinicId: params.clinicId,
      appointmentId: params.appointment.id,
      patientId: params.patient.id,
      channel: params.patient.communicationConsent ? "in_app" : "in_app",
      intervalLabel: interval,
      scheduledFor: schedIso,
      status: !params.patient.communicationConsent
        ? "blocked_no_consent"
        : providerConnected
        ? "scheduled"
        : "queued_pending_provider",
      consentVerified: params.patient.communicationConsent,
      idempotencyKey: `${params.clinicId}__${id}`,
      createdAt: params.now,
      updatedAt: params.now,
    });
  }

  return jobs;
}

// ==========================================
// Concurrent-Safe Atomic Booking Transaction
// ==========================================

export async function createAtomicBooking(
  rawInput: z.input<typeof PublicOrPatientBookSchema>,
  actor: SchedulingActor | null,
  patientIdHint?: string
): Promise<{
  appointment: AppointmentRecord;
  patient: PatientRecord;
  deduplicated: boolean;
  isNewPatient: boolean;
}> {
  const input = PublicOrPatientBookSchema.parse(rawInput);
  const clinicId = input.clinicId || actor?.clinicId || SINGLE_CLINIC_ID;
  await ensureClinicSchedulingSeeded(clinicId);

  const db = getAdminDb();
  const isStaffActor =
    actor !== null && mapAuthRoleToUserRole(actor.role) !== "patient";

  if (input.isWalkIn && !isStaffActor) {
    throw new SchedulingStateError(
      "FORBIDDEN",
      "Walk-in creation requires clinic staff authorization.",
      403
    );
  }
  if (input.overrideConflict) {
    if (!isStaffActor) {
      throw new SchedulingStateError(
        "FORBIDDEN",
        "Conflict override requires authorized clinic staff.",
        403
      );
    }
    if (!input.overrideReason || input.overrideReason.trim().length < 4) {
      throw new SchedulingStateError(
        "OVERRIDE_REASON_REQUIRED",
        "Provide an explicit override reason when forcing an overlapping walk-in.",
        400
      );
    }
  }

  const startDate = new Date(input.startAtUtc);
  if (Number.isNaN(startDate.getTime())) {
    throw new SchedulingStateError("INVALID_TIMESTAMP", "Invalid startAtUtc timestamp.", 400);
  }
  const normalizedStartUtc = startDate.toISOString();

  const txResult = await db.runTransaction(async (tx) => {
    const now = nowIso();
    const nowMs = Date.now();

    // Idempotency guard so network retries never create duplicate bookings
    if (input.idempotencyKey) {
      const idemSnap = await tx.get(
        clinicSubcollection(clinicId, "appointments")
          .where("idempotencyKey", "==", input.idempotencyKey)
          .limit(1)
      );
      if (!idemSnap.empty) {
        const existingApt = serializeDoc<AppointmentRecord>(
          idemSnap.docs[0]!.id,
          idemSnap.docs[0]!.data()
        );
        const existingPatSnap = await tx.get(
          clinicSubcollection(clinicId, "patients").doc(existingApt.patientId)
        );
        const existingPat = serializeDoc<PatientRecord>(
          existingPatSnap.id,
          existingPatSnap.data() ?? {}
        );
        return {
          appointment: existingApt,
          patient: existingPat,
          deduplicated: true,
          isNewPatient: false,
        };
      }
    }

    const branchRef = clinicSubcollection(clinicId, "branches").doc(input.branchId);
    const docRef = clinicSubcollection(clinicId, "doctors").doc(input.doctorId);
    const typeRef = clinicSubcollection(clinicId, "appointmentTypes").doc(
      input.appointmentTypeId
    );
    const settingsRef = clinicSubcollection(clinicId, "schedulingSettings").doc(
      "config"
    );
    const availRef = docRef
      .collection("availability")
      .doc(`${input.doctorId}__${input.branchId}`);

    const [
      branchSnap,
      doctorSnap,
      typeSnap,
      settingsSnap,
      availSnap,
      leavesSnap,
      locksSnap,
    ] = await Promise.all([
      tx.get(branchRef),
      tx.get(docRef),
      tx.get(typeRef),
      tx.get(settingsRef),
      tx.get(availRef),
      tx.get(docRef.collection("leave").where("active", "==", true)),
      tx.get(
        clinicSubcollection(clinicId, "bookingLocks").where(
          "doctorId",
          "==",
          input.doctorId
        )
      ),
    ]);

    if (!branchSnap.exists || !branchSnap.data()?.active) {
      throw new SchedulingStateError("BRANCH_UNAVAILABLE", "Selected clinic branch is inactive.", 404);
    }
    if (!doctorSnap.exists || !doctorSnap.data()?.active) {
      throw new SchedulingStateError("DOCTOR_UNAVAILABLE", "Selected dermatologist is unavailable.", 404);
    }
    if (!typeSnap.exists || !typeSnap.data()?.active) {
      throw new SchedulingStateError("TYPE_UNAVAILABLE", "Selected appointment type is unavailable.", 404);
    }

    const branch = serializeDoc<ClinicBranch>(branchSnap.id, branchSnap.data() ?? {});
    const doctor = serializeDoc<SchedulingDoctor>(doctorSnap.id, doctorSnap.data() ?? {});
    const aptType = serializeDoc<AppointmentTypeConfig>(typeSnap.id, typeSnap.data() ?? {});
    const settings = serializeDoc<SchedulingSettings>(
      settingsSnap.id,
      settingsSnap.data() ?? {}
    );

    if (!aptType.branchIds.includes(branch.id)) {
      throw new SchedulingStateError(
        "UNSUPPORTED_BRANCH",
        `${aptType.name} is not offered at ${branch.name}.`,
        400
      );
    }
    if (!aptType.eligibleDoctorIds.includes(doctor.id)) {
      throw new SchedulingStateError(
        "INELIGIBLE_DOCTOR",
        `${doctor.displayName} does not perform ${aptType.name}.`,
        400
      );
    }

    const tz = branch.timezone || DEFAULT_CLINIC_TIMEZONE;
    const localDate = formatDateInTz(startDate, tz);
    const localTimeLabel = formatTime12InTz(startDate, tz);
    const durationMin = aptType.durationMin || 30;
    const bufferMin = aptType.bufferAfterMin ?? 0;
    const endAtUtc = new Date(startDate.getTime() + durationMin * 60_000).toISOString();
    const bufferedEndAtUtc = new Date(
      startDate.getTime() + (durationMin + bufferMin) * 60_000
    ).toISOString();

    const activeLocks = locksSnap.docs
      .map((d) => serializeDoc<BookingLock>(d.id, d.data()))
      .filter((l) => l.branchId === branch.id);

    const leaves = leavesSnap.docs.map((d) => serializeDoc<DoctorLeave>(d.id, d.data()));

    // Check deterministic slot & overlapping intervals atomically
    const startMs = startDate.getTime();
    const bufferedEndMs = new Date(bufferedEndAtUtc).getTime();
    const hasActiveLockConflict = activeLocks.some((lock) =>
      isLockBlockingInterval(lock, startMs, bufferedEndMs, nowMs)
    );

    // For normal bookings (not staff conflict-override walk-ins), enforce real availability & notice rules
    if (!input.overrideConflict) {
      if (startMs < nowMs - 60_000) {
        throw new SchedulingStateError(
          "PAST_DATE_REJECTED",
          "Cannot book an appointment in the past.",
          400
        );
      }

      if (hasActiveLockConflict) {
        throw new SchedulingStateError(
          "SLOT_UNAVAILABLE",
          "This slot was just reserved by another patient. Please pick another time.",
          409
        );
      }

      if (availSnap.exists) {
        const availability = serializeDoc<DoctorAvailability>(
          availSnap.id,
          availSnap.data() ?? {}
        );
        const computed = computeSlotsForDate({
          clinicId,
          branch,
          doctorId: doctor.id,
          availability,
          appointmentType: aptType,
          leaves,
          activeLocksOrAppointments: activeLocks,
          dateYmd: localDate,
          nowUtc: new Date(nowMs),
          roomId: input.roomId,
        });

        const matchingSlot = computed.slots.find(
          (s) => s.startAtUtc === normalizedStartUtc
        );
        if (!matchingSlot || !matchingSlot.available) {
          const reason = matchingSlot?.unavailableReason ?? computed.dayStatus;
          throw new SchedulingStateError(
            "SLOT_UNAVAILABLE",
            `Selected slot is not available (${reason}). Please select an open slot.`,
            409
          );
        }
      }
    }

    // Check room collision if roomId supplied
    let assignedRoomId = input.roomId;
    if (!assignedRoomId && aptType.requiresRoom) {
      const branchRooms = settings.rooms.filter(
        (r) => r.active && r.branchId === branch.id
      );
      const freeRoom = branchRooms.find(
        (r) =>
          !activeLocks.some(
            (l) =>
              l.roomId === r.id &&
              l.status !== "released" &&
              intervalsOverlap(
                startMs,
                new Date(endAtUtc).getTime(),
                new Date(l.startAt).getTime(),
                new Date(l.endAt).getTime()
              )
          )
      );
      if (!freeRoom && !input.overrideConflict) {
        throw new SchedulingStateError(
          "ROOM_UNAVAILABLE",
          "No procedure suite/room is free for that time slot.",
          409
        );
      }
      assignedRoomId = freeRoom?.id;
    }

    const effectivePatientId =
      actor && mapAuthRoleToUserRole(actor.role) === "patient"
        ? actor.patientId || actor.uid
        : patientIdHint;

    const {
      patient,
      isNewPatient,
      commitWrite: commitPatientWrite,
    } = await findOrPreparePatient(
      tx,
      clinicId,
      {
        patientId: effectivePatientId,
        fullName: input.fullName,
        mobile: input.mobile,
        email: input.email,
        dob: input.dob,
        gender: input.gender,
        doctorId: doctor.id,
        doctorName: doctor.displayName,
        communicationConsent: input.communicationConsent,
        userId:
          actor && mapAuthRoleToUserRole(actor.role) === "patient"
            ? actor.uid
            : undefined,
      },
      now
    );

    const aptRef = clinicSubcollection(clinicId, "appointments").doc();
    const lockId = input.overrideConflict
      ? `${buildDeterministicSlotKey({
          clinicId,
          branchId: branch.id,
          doctorId: doctor.id,
          startAtUtc: normalizedStartUtc,
        })}__override_${aptRef.id.slice(0, 6)}`
      : buildDeterministicSlotKey({
          clinicId,
          branchId: branch.id,
          doctorId: doctor.id,
          startAtUtc: normalizedStartUtc,
        });

    const lockRef = clinicSubcollection(clinicId, "bookingLocks").doc(lockId);
    const qSeqRef = clinicSubcollection(clinicId, "sequences").doc(
      `queue_${localDate}`
    );

    // Execute remaining transaction reads BEFORE any writes
    const [existingLockDoc, qSeqSnap] = await Promise.all([
      tx.get(lockRef),
      input.isWalkIn ? tx.get(qSeqRef) : Promise.resolve(null),
    ]);

    if (
      !input.overrideConflict &&
      existingLockDoc.exists &&
      existingLockDoc.data()?.status === "active"
    ) {
      throw new SchedulingStateError(
        "SLOT_UNAVAILABLE",
        "Concurrent booking detected — slot is already reserved.",
        409
      );
    }

    let tokenNo: string | undefined;
    let nextQNum: number | undefined;
    if (input.isWalkIn && qSeqSnap) {
      nextQNum = (qSeqSnap.exists ? Number(qSeqSnap.data()?.value ?? 0) : 0) + 1;
      tokenNo = `${settings.queueTokenPrefix || "DC"}-${String(nextQNum).padStart(
        3,
        "0"
      )}`;
    }

    // All reads complete — execute transaction writes
    commitPatientWrite();
    if (input.isWalkIn && nextQNum !== undefined) {
      tx.set(qSeqRef, { value: nextQNum, updatedAt: now }, { merge: true });
    }

    const bookingReference = `DM-${localDate.replace(/-/g, "").slice(2)}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const initialStatus: AppointmentStatus = input.isWalkIn
      ? "Checked In"
      : isStaffActor
      ? "Confirmed"
      : "Pending";

    const appointment: AppointmentRecord = {
      id: aptRef.id,
      clinicId,
      branchId: branch.id,
      branchName: branch.name,
      clinicTimezone: tz,
      bookingReference,
      patientId: patient.id,
      patientCode: patient.patientCode,
      patientName: input.fullName.trim() || patient.fullName,
      patientMobile: patient.mobile,
      doctorId: doctor.id,
      doctorName: doctor.displayName,
      appointmentTypeId: aptType.id,
      appointmentTypeName: aptType.name,
      consultationMode: input.isWalkIn ? "Walk-In" : input.consultationMode,
      roomId: assignedRoomId,
      startAt: normalizedStartUtc,
      endAt: endAtUtc,
      durationMin,
      bufferAfterMin: bufferMin,
      localDate,
      localTimeLabel,
      feePaise: aptType.pricePaise ?? doctor.feePaise,
      status: initialStatus,
      tokenNo,
      isWalkIn: input.isWalkIn,
      overrideReason: input.overrideConflict ? input.overrideReason : undefined,
      bookingNotes: input.bookingNotes?.trim() || undefined,
      policyAcceptedAt: now,
      lockId,
      idempotencyKey: input.idempotencyKey,
      rescheduleCount: 0,
      createdById: actor?.uid ?? `public_patient_${patient.id}`,
      createdByRole: actor?.role ?? "patient",
      createdAt: now,
      updatedAt: now,
    };

    const lockDoc: BookingLock = {
      id: lockId,
      clinicId,
      branchId: branch.id,
      doctorId: doctor.id,
      roomId: assignedRoomId,
      appointmentId: appointment.id,
      startAt: normalizedStartUtc,
      endAt: endAtUtc,
      bufferedEndAt: bufferedEndAtUtc,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };

    const histRef = clinicSubcollection(clinicId, "appointmentHistory").doc();
    const histEntry: AppointmentHistoryEntry = {
      id: histRef.id,
      clinicId,
      appointmentId: appointment.id,
      previousStatus: "None",
      newStatus: initialStatus,
      action: input.isWalkIn ? "walkin_created" : "booked",
      actorId: actor?.uid ?? patient.id,
      actorName: actor?.displayName ?? patient.fullName,
      actorRole: actor?.role ?? "patient",
      reason: input.overrideConflict ? `Override: ${input.overrideReason}` : undefined,
      newStartAt: normalizedStartUtc,
      at: now,
    };

    tx.set(lockRef, stripUndefined(lockDoc));
    tx.set(aptRef, stripUndefined(appointment));
    tx.set(histRef, stripUndefined(histEntry));

    if (input.isWalkIn && tokenNo) {
      const qRef = clinicSubcollection(clinicId, "queueEntries").doc(appointment.id);
      const qEntry: QueueEntry = stripUndefined<QueueEntry>({
        id: appointment.id,
        clinicId,
        branchId: branch.id,
        appointmentId: appointment.id,
        patientId: patient.id,
        patientName: patient.fullName,
        patientCode: patient.patientCode,
        doctorId: doctor.id,
        doctorName: doctor.displayName,
        localDate,
        tokenNo,
        roomId: assignedRoomId,
        status: "Checked In",
        priority: "Walk-In",
        checkedInAt: now,
      });
      tx.set(qRef, qEntry);
    }

    const reminderJobs = createReminderDocsForAppointment({
      clinicId,
      appointment,
      patient,
      intervals: settings.reminderIntervals ?? ["24h_before", "2h_before"],
      now,
    });
    for (const job of reminderJobs) {
      tx.set(clinicSubcollection(clinicId, "reminderJobs").doc(job.id), job);
    }

    return { appointment, patient, deduplicated: false, isNewPatient };
  });

  if (!txResult.deduplicated) {
    await writeAuditLog({
      clinicId,
      actorId: actor?.uid ?? txResult.patient.id,
      actorName: actor?.displayName ?? txResult.patient.fullName,
      role: mapAuthRoleToUserRole(actor?.role ?? "patient"),
      action: input.isWalkIn ? "appointment.walkin_created" : "appointment.booked",
      entityType: "Appointment",
      entityId: txResult.appointment.id,
      patientId: txResult.patient.id,
      summary: `Booked ${txResult.appointment.appointmentTypeName} (${txResult.appointment.bookingReference}) on ${txResult.appointment.localDate} at ${txResult.appointment.localTimeLabel}`,
    });
    await createAppNotification({
      clinicId,
      recipientType: "doctor",
      recipientId: txResult.appointment.doctorId,
      appointmentId: txResult.appointment.id,
      bookingReference: txResult.appointment.bookingReference,
      title: txResult.appointment.isWalkIn
        ? "Walk-In Patient Checked In"
        : "New Appointment Request",
      message: `${txResult.appointment.patientName} scheduled ${txResult.appointment.appointmentTypeName} for ${txResult.appointment.localDate} at ${txResult.appointment.localTimeLabel} (${txResult.appointment.bookingReference}).`,
      eventType: "booked",
    });
  }

  return txResult;
}

// ==========================================
// Query Appointments (Role-Scoped & Sanitized)
// ==========================================

async function getAuthorizedPatientIdsForActor(
  actor: SchedulingActor
): Promise<string[]> {
  const ids = new Set<string>();
  if (actor.patientId) ids.add(actor.patientId);
  if (actor.uid) ids.add(actor.uid);

  const patientsCol = clinicSubcollection(actor.clinicId, "patients");
  const queries: Promise<FirebaseFirestore.QuerySnapshot>[] = [
    patientsCol.where("userId", "==", actor.uid).get(),
  ];
  const emailLower = actor.email?.trim().toLowerCase();
  if (emailLower) {
    queries.push(patientsCol.where("email", "==", emailLower).get());
  }

  const snaps = await Promise.all(queries);
  for (const snap of snaps) {
    for (const doc of snap.docs) {
      ids.add(doc.id);
      if (!doc.data().userId && actor.uid) {
        await doc.ref.set({ userId: actor.uid }, { merge: true });
      }
    }
  }
  return Array.from(ids);
}

export async function listAppointmentsForActor(
  actor: SchedulingActor,
  filters: {
    branchId?: string;
    doctorId?: string;
    patientId?: string;
    status?: AppointmentStatus;
    dateFrom?: string;
    dateTo?: string;
  } = {}
): Promise<AppointmentRecord[]> {
  await ensureClinicSchedulingSeeded(actor.clinicId);
  const role = mapAuthRoleToUserRole(actor.role);

  let docs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
  if (role === "patient") {
    const allowedIds = await getAuthorizedPatientIdsForActor(actor);
    const col = clinicSubcollection(actor.clinicId, "appointments");
    if (allowedIds.length === 1) {
      docs = (await col.where("patientId", "==", allowedIds[0]!).get()).docs;
    } else if (allowedIds.length > 1) {
      docs = (
        await col.where("patientId", "in", allowedIds.slice(0, 10)).get()
      ).docs;
    }
  } else {
    let query: FirebaseFirestore.Query = clinicSubcollection(
      actor.clinicId,
      "appointments"
    );
    if (role === "dermatologist" && actor.doctorId) {
      query = query.where("doctorId", "==", actor.doctorId);
    } else if (filters.doctorId) {
      query = query.where("doctorId", "==", filters.doctorId);
    }
    docs = (await query.get()).docs;
  }

  let list = docs.map((d) =>
    serializeDoc<AppointmentRecord>(d.id, d.data())
  );

  if (filters.branchId) list = list.filter((a) => a.branchId === filters.branchId);
  if (filters.patientId && role !== "patient") {
    list = list.filter((a) => a.patientId === filters.patientId);
  }
  if (filters.status) list = list.filter((a) => a.status === filters.status);
  if (filters.dateFrom) list = list.filter((a) => a.localDate >= filters.dateFrom!);
  if (filters.dateTo) list = list.filter((a) => a.localDate <= filters.dateTo!);

  // Receptionist access stays strictly operational (strip any clinical notes if present)
  if (role === "receptionist") {
    list = list.map((a) => ({ ...a, bookingNotes: a.bookingNotes }));
  }

  list.sort((a, b) => b.startAt.localeCompare(a.startAt));
  return list;
}

export async function getAppointmentDetailsForActor(
  actor: SchedulingActor,
  appointmentId: string
) {
  await ensureClinicSchedulingSeeded(actor.clinicId);
  const aptSnap = await clinicSubcollection(actor.clinicId, "appointments")
    .doc(appointmentId)
    .get();
  if (!aptSnap.exists) {
    throw new SchedulingStateError("NOT_FOUND", "Appointment not found", 404);
  }
  const appointment = serializeDoc<AppointmentRecord>(
    aptSnap.id,
    aptSnap.data() ?? {}
  );
  const extraIds =
    mapAuthRoleToUserRole(actor.role) === "patient"
      ? await getAuthorizedPatientIdsForActor(actor)
      : [];
  assertCanAccessAppointment(actor, appointment, extraIds);

  const [patSnap, historySnap] = await Promise.all([
    clinicSubcollection(actor.clinicId, "patients")
      .doc(appointment.patientId)
      .get(),
    clinicSubcollection(actor.clinicId, "appointmentHistory")
      .where("appointmentId", "==", appointment.id)
      .get(),
  ]);

  const patient = patSnap.exists
    ? serializeDoc<PatientRecord>(patSnap.id, patSnap.data() ?? {})
    : null;
  const history = historySnap.docs
    .map((d) => serializeDoc<AppointmentHistoryEntry>(d.id, d.data()))
    .sort((a, b) => a.at.localeCompare(b.at));

  const role = mapAuthRoleToUserRole(actor.role);
  const canSeeClinical = role === "dermatologist" || role === "assistant_doctor";

  return {
    appointment,
    patient: patient
      ? {
          id: patient.id,
          patientCode: patient.patientCode,
          fullName: patient.fullName,
          mobile: patient.mobile,
          email: patient.email,
          allergies: canSeeClinical ? patient.allergies : undefined,
          medicalHistorySummary: canSeeClinical
            ? patient.medicalHistorySummary
            : undefined,
        }
      : null,
    history,
  };
}

// ==========================================
// Lifecycle Transitions, Rescheduling & Cancellation
// ==========================================

export async function transitionAppointmentStatus(
  actor: SchedulingActor,
  rawInput: z.input<typeof TransitionStatusSchema>
): Promise<AppointmentRecord> {
  const input = TransitionStatusSchema.parse(rawInput);
  await ensureClinicSchedulingSeeded(actor.clinicId);

  const extraIds =
    mapAuthRoleToUserRole(actor.role) === "patient"
      ? await getAuthorizedPatientIdsForActor(actor)
      : [];

  const db = getAdminDb();
  const aptRef = clinicSubcollection(actor.clinicId, "appointments").doc(
    input.appointmentId
  );

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(aptRef);
    if (!snap.exists) {
      throw new SchedulingStateError("NOT_FOUND", "Appointment not found", 404);
    }
    const existing = serializeDoc<AppointmentRecord>(snap.id, snap.data() ?? {});
    assertCanAccessAppointment(actor, existing, extraIds);

    const role = mapAuthRoleToUserRole(actor.role);
    if (role === "patient") {
      if (input.nextStatus !== "Cancelled") {
        throw new SchedulingStateError(
          "FORBIDDEN",
          "Patients may only cancel appointments.",
          403
        );
      }
      if (!canCancelStatus(existing.status)) {
        throw new SchedulingStateError(
          "INVALID_STATUS_TRANSITION",
          `Cannot cancel an appointment in '${existing.status}' state.`,
          409
        );
      }
      const settingsSnap = await tx.get(
        clinicSubcollection(actor.clinicId, "schedulingSettings").doc("config")
      );
      const cancelHours = Number(
        settingsSnap.data()?.cancellationWindowHours ?? 4
      );
      const msUntilStart = new Date(existing.startAt).getTime() - Date.now();
      if (msUntilStart < cancelHours * 3_600_000) {
        throw new SchedulingStateError(
          "POLICY_WINDOW_PASSED",
          `Online cancellation must be completed at least ${cancelHours} hours before appointment start. Please contact the clinic desk.`,
          409
        );
      }
    }

    assertValidAppointmentTransition(existing.status, input.nextStatus);
    const now = nowIso();

    const patch: Partial<AppointmentRecord> = {
      status: input.nextStatus,
      updatedAt: now,
    };

    if (input.roomId) patch.roomId = input.roomId;

    // Execute all reads BEFORE any writes in transitionAppointmentStatus
    const qSeqRef = clinicSubcollection(actor.clinicId, "sequences").doc(
      `queue_${existing.localDate}`
    );
    const needQueueToken = input.nextStatus === "Checked In" && !existing.tokenNo;
    const needRemCancel = isSlotLockReleasedStatus(input.nextStatus);
    const [qSeqSnap, remSnap] = await Promise.all([
      needQueueToken ? tx.get(qSeqRef) : Promise.resolve(null),
      needRemCancel
        ? tx.get(
            clinicSubcollection(actor.clinicId, "reminderJobs").where(
              "appointmentId",
              "==",
              existing.id
            )
          )
        : Promise.resolve(null),
    ]);

    let nextQNum: number | undefined;
    if (needQueueToken && qSeqSnap) {
      nextQNum = (qSeqSnap.exists ? Number(qSeqSnap.data()?.value ?? 0) : 0) + 1;
      patch.tokenNo = `DC-${String(nextQNum).padStart(3, "0")}`;
    }

    if (input.nextStatus === "In Consultation") {
      patch.consultationStartedAt = now;
    } else if (input.nextStatus === "Completed") {
      patch.completedAt = now;
    } else if (input.nextStatus === "Cancelled") {
      patch.cancelledAt = now;
      patch.cancelledById = actor.uid;
      patch.cancellationReason = input.reason || "Cancelled via schedule";
    }

    // All reads complete — execute writes
    if (needQueueToken && nextQNum !== undefined) {
      tx.set(qSeqRef, { value: nextQNum, updatedAt: now }, { merge: true });
    }
    tx.update(aptRef, stripUndefined(patch));

    // Release booking lock & cancel pending reminders on Cancelled or No Show
    if (needRemCancel) {
      const lockRef = clinicSubcollection(actor.clinicId, "bookingLocks").doc(
        existing.lockId
      );
      tx.set(
        lockRef,
        { status: "released", updatedAt: now },
        { merge: true }
      );
      if (remSnap) {
        for (const r of remSnap.docs) {
          if (r.data().status !== "sent") {
            tx.update(r.ref, { status: "cancelled", updatedAt: now });
          }
        }
      }
    }

    // Sync live queue entry
    const queueRef = clinicSubcollection(actor.clinicId, "queueEntries").doc(
      existing.id
    );
    if (input.nextStatus === "Checked In") {
      tx.set(
        queueRef,
        stripUndefined({
          id: existing.id,
          clinicId: actor.clinicId,
          branchId: existing.branchId,
          appointmentId: existing.id,
          patientId: existing.patientId,
          patientName: existing.patientName,
          patientCode: existing.patientCode,
          doctorId: existing.doctorId,
          doctorName: existing.doctorName,
          localDate: existing.localDate,
          tokenNo: patch.tokenNo || existing.tokenNo || "DC-001",
          roomId: patch.roomId ?? existing.roomId,
          status: "Checked In",
          priority: existing.isWalkIn ? "Walk-In" : "Normal",
          checkedInAt: now,
        } satisfies QueueEntry),
        { merge: true }
      );
    } else if (input.nextStatus === "In Consultation") {
      tx.set(
        queueRef,
        stripUndefined({
          status: "In Consultation",
          calledAt: now,
          roomId: patch.roomId ?? existing.roomId,
        }),
        { merge: true }
      );
    } else if (input.nextStatus === "Completed") {
      tx.set(
        queueRef,
        { status: "Completed", completedAt: now },
        { merge: true }
      );
    } else if (
      input.nextStatus === "Cancelled" ||
      input.nextStatus === "No Show"
    ) {
      tx.set(
        queueRef,
        {
          status: "Removed",
          removeReason: input.reason || input.nextStatus,
        },
        { merge: true }
      );
    }

    const actionMap: Record<AppointmentStatus, AppointmentHistoryEntry["action"]> = {
      Pending: "booked",
      Confirmed: "confirmed",
      "Checked In": "checked_in",
      "In Consultation": "started_consultation",
      Completed: "completed",
      Cancelled: "cancelled",
      "No Show": "marked_no_show",
      "Affected by Doctor Unavailability": "marked_unavailable",
      "Rescheduling Pending": "reschedule_proposed",
      "Awaiting Patient Confirmation": "reschedule_proposed",
      Rescheduled: "rescheduled",
    };

    const histRef = clinicSubcollection(actor.clinicId, "appointmentHistory").doc();
    tx.set(
      histRef,
      stripUndefined({
        id: histRef.id,
        clinicId: actor.clinicId,
        appointmentId: existing.id,
        previousStatus: existing.status,
        newStatus: input.nextStatus,
        action: actionMap[input.nextStatus],
        actorId: actor.uid,
        actorName: actor.displayName,
        actorRole: actor.role,
        reason: input.reason,
        at: now,
      } satisfies AppointmentHistoryEntry)
    );

    return { ...existing, ...patch };
  });

  // On cancellation, surface matching waitlisted patients for that date
  if (input.nextStatus === "Cancelled") {
    const wlSnap = await clinicSubcollection(actor.clinicId, "waitlist")
      .where("doctorId", "==", updated.doctorId)
      .get();
    const now = nowIso();
    for (const d of wlSnap.docs) {
      const w = serializeDoc<WaitlistEntry>(d.id, d.data());
      if (w.status === "waiting" && w.preferredDate === updated.localDate) {
        await d.ref.update({ status: "notified_slot_open", updatedAt: now });
      }
    }
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.uid,
    actorName: actor.displayName,
    role: mapAuthRoleToUserRole(actor.role),
    action: `appointment.${input.nextStatus.toLowerCase().replace(/\s+/g, "_")}`,
    entityType: "Appointment",
    entityId: updated.id,
    patientId: updated.patientId,
    reason: input.reason,
    summary: `Appointment ${updated.bookingReference} moved to ${input.nextStatus}`,
  });

  const actorRole = mapAuthRoleToUserRole(actor.role);
  if (input.nextStatus === "Confirmed") {
    await createAppNotification({
      clinicId: actor.clinicId,
      recipientType: "patient",
      recipientId: updated.patientId,
      appointmentId: updated.id,
      bookingReference: updated.bookingReference,
      title: "Appointment Confirmed",
      message: `${updated.doctorName} confirmed ${updated.bookingReference} on ${updated.localDate} at ${updated.localTimeLabel}.`,
      eventType: "confirmed",
    });
  } else if (input.nextStatus === "Cancelled") {
    if (actorRole === "patient") {
      await createAppNotification({
        clinicId: actor.clinicId,
        recipientType: "doctor",
        recipientId: updated.doctorId,
        appointmentId: updated.id,
        bookingReference: updated.bookingReference,
        title: "Appointment Cancelled by Patient",
        message: `${updated.patientName} cancelled ${updated.bookingReference} (${updated.localDate} at ${updated.localTimeLabel}).`,
        eventType: "cancelled",
      });
    } else {
      await createAppNotification({
        clinicId: actor.clinicId,
        recipientType: "patient",
        recipientId: updated.patientId,
        appointmentId: updated.id,
        bookingReference: updated.bookingReference,
        title: "Appointment Declined / Cancelled",
        message: `${updated.bookingReference} (${updated.localDate} at ${updated.localTimeLabel}) was cancelled by the clinic${input.reason ? `: ${input.reason}` : "."}`,
        eventType: "rejected",
      });
    }
  } else if (input.nextStatus === "Completed") {
    await createAppNotification({
      clinicId: actor.clinicId,
      recipientType: "patient",
      recipientId: updated.patientId,
      appointmentId: updated.id,
      bookingReference: updated.bookingReference,
      title: "Consultation Completed",
      message: `Your visit ${updated.bookingReference} with ${updated.doctorName} has been marked completed.`,
      eventType: "completed",
    });
  }

  return updated;
}

export async function rescheduleAppointment(
  actor: SchedulingActor,
  rawInput: z.input<typeof RescheduleAppointmentSchema>
): Promise<AppointmentRecord> {
  const input = RescheduleAppointmentSchema.parse(rawInput);
  await ensureClinicSchedulingSeeded(actor.clinicId);

  const newStart = new Date(input.newStartAtUtc);
  if (Number.isNaN(newStart.getTime()) || newStart.getTime() < Date.now() - 60_000) {
    throw new SchedulingStateError(
      "INVALID_SLOT",
      "Choose a valid future date and time slot for rescheduling.",
      400
    );
  }
  const normalizedNewStart = newStart.toISOString();
  const extraIds =
    mapAuthRoleToUserRole(actor.role) === "patient"
      ? await getAuthorizedPatientIdsForActor(actor)
      : [];

  const db = getAdminDb();
  const aptRef = clinicSubcollection(actor.clinicId, "appointments").doc(
    input.appointmentId
  );

  const result = await db.runTransaction(async (tx) => {
    const aptSnap = await tx.get(aptRef);
    if (!aptSnap.exists) {
      throw new SchedulingStateError("NOT_FOUND", "Appointment not found", 404);
    }
    const existing = serializeDoc<AppointmentRecord>(
      aptSnap.id,
      aptSnap.data() ?? {}
    );
    assertCanAccessAppointment(actor, existing, extraIds);

    if (!canRescheduleStatus(existing.status)) {
      throw new SchedulingStateError(
        "INVALID_STATUS_TRANSITION",
        `Appointments in '${existing.status}' status cannot be rescheduled.`,
        409
      );
    }

    const branchId = input.newBranchId || existing.branchId;
    const branchSnap = await tx.get(
      clinicSubcollection(actor.clinicId, "branches").doc(branchId)
    );
    const settingsSnap = await tx.get(
      clinicSubcollection(actor.clinicId, "schedulingSettings").doc("config")
    );
    const availSnap = await tx.get(
      clinicSubcollection(actor.clinicId, "doctors")
        .doc(existing.doctorId)
        .collection("availability")
        .doc(`${existing.doctorId}__${branchId}`)
    );
    const leavesSnap = await tx.get(
      clinicSubcollection(actor.clinicId, "doctors")
        .doc(existing.doctorId)
        .collection("leave")
        .where("active", "==", true)
    );
    const locksSnap = await tx.get(
      clinicSubcollection(actor.clinicId, "bookingLocks").where(
        "doctorId",
        "==",
        existing.doctorId
      )
    );

    const role = mapAuthRoleToUserRole(actor.role);
    if (role === "patient") {
      const rescheduleHours = Number(
        settingsSnap.data()?.rescheduleWindowHours ?? 2
      );
      if (new Date(existing.startAt).getTime() - Date.now() < rescheduleHours * 3_600_000) {
        throw new SchedulingStateError(
          "POLICY_WINDOW_PASSED",
          `Rescheduling requires at least ${rescheduleHours} hours notice before the original slot.`,
          409
        );
      }
    }

    const branch = serializeDoc<ClinicBranch>(branchSnap.id, branchSnap.data() ?? {});
    const tz = branch.timezone || DEFAULT_CLINIC_TIMEZONE;
    const newEndAt = new Date(
      newStart.getTime() + existing.durationMin * 60_000
    ).toISOString();
    const newBufferedEndAt = new Date(
      newStart.getTime() + (existing.durationMin + existing.bufferAfterMin) * 60_000
    ).toISOString();

    const now = nowIso();
    const nowMs = Date.now();
    const activeLocks = locksSnap.docs
      .map((d) => serializeDoc<BookingLock>(d.id, d.data()))
      .filter((l) => l.branchId === branchId);

    const conflict = activeLocks.some((l) =>
      isLockBlockingInterval(
        l,
        newStart.getTime(),
        new Date(newBufferedEndAt).getTime(),
        nowMs,
        existing.id
      )
    );
    if (conflict) {
      throw new SchedulingStateError(
        "SLOT_UNAVAILABLE",
        "The selected reschedule slot is unavailable.",
        409
      );
    }

    // Check doctor leaves on new date
    const newLocalDate = formatDateInTz(newStart, tz);
    const leaves = leavesSnap.docs.map((d) => serializeDoc<DoctorLeave>(d.id, d.data()));
    if (availSnap.exists) {
      const availability = serializeDoc<DoctorAvailability>(
        availSnap.id,
        availSnap.data() ?? {}
      );
      const fakeType: AppointmentTypeConfig = {
        id: existing.appointmentTypeId,
        clinicId: actor.clinicId,
        name: existing.appointmentTypeName,
        description: "",
        durationMin: existing.durationMin,
        bufferAfterMin: existing.bufferAfterMin,
        consultationModes: ["In-clinic", "Online"],
        eligibleDoctorIds: [existing.doctorId],
        branchIds: [branchId],
        active: true,
        updatedAt: now,
      };
      const check = computeSlotsForDate({
        clinicId: actor.clinicId,
        branch,
        doctorId: existing.doctorId,
        availability,
        appointmentType: fakeType,
        leaves,
        activeLocksOrAppointments: activeLocks.filter(
          (l) => l.appointmentId !== existing.id
        ),
        dateYmd: newLocalDate,
        nowUtc: new Date(nowMs),
      });
      const match = check.slots.find((s) => s.startAtUtc === normalizedNewStart);
      if (!match || !match.available) {
        throw new SchedulingStateError(
          "SLOT_UNAVAILABLE",
          "Doctor is unavailable or blocked at the requested reschedule time.",
          409
        );
      }
    }

    const newLockId = buildDeterministicSlotKey({
      clinicId: actor.clinicId,
      branchId,
      doctorId: existing.doctorId,
      startAtUtc: normalizedNewStart,
    });

    // Release old lock & reserve new lock atomically
    if (existing.lockId !== newLockId) {
      tx.set(
        clinicSubcollection(actor.clinicId, "bookingLocks").doc(existing.lockId),
        { status: "released", updatedAt: now },
        { merge: true }
      );
    }

    tx.set(
      clinicSubcollection(actor.clinicId, "bookingLocks").doc(newLockId),
      stripUndefined({
        id: newLockId,
        clinicId: actor.clinicId,
        branchId,
        doctorId: existing.doctorId,
        roomId: input.roomId ?? existing.roomId,
        appointmentId: existing.id,
        startAt: normalizedNewStart,
        endAt: newEndAt,
        bufferedEndAt: newBufferedEndAt,
        status: "active",
        createdAt: now,
        updatedAt: now,
      } satisfies BookingLock)
    );

    const newLocalTimeLabel = formatTime12InTz(newStart, tz);
    const patch: Partial<AppointmentRecord> = stripUndefined({
      branchId,
      branchName: branch.name,
      clinicTimezone: tz,
      startAt: normalizedNewStart,
      endAt: newEndAt,
      localDate: newLocalDate,
      localTimeLabel: newLocalTimeLabel,
      lockId: newLockId,
      roomId: input.roomId ?? existing.roomId,
      rescheduleCount: (existing.rescheduleCount ?? 0) + 1,
      updatedAt: now,
    });

    tx.update(aptRef, patch);

    const histRef = clinicSubcollection(actor.clinicId, "appointmentHistory").doc();
    tx.set(histRef, {
      id: histRef.id,
      clinicId: actor.clinicId,
      appointmentId: existing.id,
      previousStatus: existing.status,
      newStatus: existing.status,
      action: "rescheduled",
      actorId: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      reason: input.reason || "Rescheduled",
      previousStartAt: existing.startAt,
      newStartAt: normalizedNewStart,
      at: now,
    } satisfies AppointmentHistoryEntry);

    return { ...existing, ...patch };
  });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.uid,
    actorName: actor.displayName,
    role: mapAuthRoleToUserRole(actor.role),
    action: "appointment.rescheduled",
    entityType: "Appointment",
    entityId: result.id,
    patientId: result.patientId,
    reason: input.reason,
    summary: `Rescheduled ${result.bookingReference} to ${result.localDate} ${result.localTimeLabel}`,
  });

  const actorRole = mapAuthRoleToUserRole(actor.role);
  await createAppNotification({
    clinicId: actor.clinicId,
    recipientType: actorRole === "patient" ? "doctor" : "patient",
    recipientId: actorRole === "patient" ? result.doctorId : result.patientId,
    appointmentId: result.id,
    bookingReference: result.bookingReference,
    title: "Appointment Rescheduled",
    message: `${result.bookingReference} moved to ${result.localDate} at ${result.localTimeLabel}.`,
    eventType: "rescheduled",
  });

  return result;
}

// ==========================================
// Doctor Availability & Leave Updates (With Conflict Guard)
// ==========================================

export async function saveDoctorAvailability(
  actor: SchedulingActor,
  rawInput: z.input<typeof UpsertAvailabilitySchema>
) {
  const input = UpsertAvailabilitySchema.parse(rawInput);
  await ensureClinicSchedulingSeeded(actor.clinicId);

  const role = mapAuthRoleToUserRole(actor.role);
  if (
    role === "dermatologist" &&
    actor.doctorId &&
    actor.doctorId !== input.doctorId
  ) {
    throw new SchedulingStateError(
      "FORBIDDEN",
      "Doctors may only manage their own schedule.",
      403
    );
  }

  const now = nowIso();
  const availId = `${input.doctorId}__${input.branchId}`;
  const availDoc: DoctorAvailability = {
    id: availId,
    clinicId: actor.clinicId,
    doctorId: input.doctorId,
    branchId: input.branchId,
    slotIntervalMin: input.slotIntervalMin,
    defaultDurationMin: input.defaultDurationMin,
    bufferMin: input.bufferMin,
    advanceBookingDays: input.advanceBookingDays,
    minBookingNoticeMin: input.minBookingNoticeMin,
    maxDailyAppointments: input.maxDailyAppointments,
    weeklyRules: input.weeklyRules,
    updatedAt: now,
    updatedById: actor.uid,
  };

  const aptsSnap = await clinicSubcollection(actor.clinicId, "appointments")
    .where("doctorId", "==", input.doctorId)
    .get();
  const futureApts = aptsSnap.docs
    .map((d) => serializeDoc<AppointmentRecord>(d.id, d.data()))
    .filter((a) => a.branchId === input.branchId && a.startAt >= now);

  const conflicts = detectScheduleConflicts({
    appointments: futureApts,
    leaves: [],
    availability: availDoc,
  });

  if (conflicts.length > 0 && !input.acknowledgeConflicts) {
    return { saved: false, conflicts, availability: null };
  }

  await clinicSubcollection(actor.clinicId, "doctors")
    .doc(input.doctorId)
    .collection("availability")
    .doc(availId)
    .set(availDoc, { merge: true });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.uid,
    actorName: actor.displayName,
    role,
    action: "doctor_availability.updated",
    entityType: "DoctorAvailability",
    entityId: availId,
    summary: `Updated availability for ${input.doctorId} at ${input.branchId} (${conflicts.length} existing conflicts acknowledged)`,
  });

  return { saved: true, conflicts, availability: availDoc };
}

export async function addDoctorLeaveWithConflictCheck(
  actor: SchedulingActor,
  rawInput: z.input<typeof CreateLeaveSchema>
) {
  const input = CreateLeaveSchema.parse(rawInput);
  await ensureClinicSchedulingSeeded(actor.clinicId);

  const role = mapAuthRoleToUserRole(actor.role);
  if (
    role === "dermatologist" &&
    actor.doctorId &&
    actor.doctorId !== input.doctorId
  ) {
    throw new SchedulingStateError(
      "FORBIDDEN",
      "Doctors may only block dates for their own schedule.",
      403
    );
  }

  if (input.endDate < input.startDate) {
    throw new SchedulingStateError(
      "INVALID_RANGE",
      "End date cannot precede start date.",
      400
    );
  }

  const now = nowIso();
  const leaveRef = clinicSubcollection(actor.clinicId, "doctors")
    .doc(input.doctorId)
    .collection("leave")
    .doc();

  const leaveDoc: DoctorLeave = {
    id: leaveRef.id,
    clinicId: actor.clinicId,
    doctorId: input.doctorId,
    branchId: input.branchId,
    type: input.type,
    startDate: input.startDate,
    endDate: input.endDate,
    startTime: input.startTime,
    endTime: input.endTime,
    reason: input.reason.trim(),
    createdById: actor.uid,
    createdAt: now,
    active: true,
  };

  const aptsSnap = await clinicSubcollection(actor.clinicId, "appointments")
    .where("doctorId", "==", input.doctorId)
    .get();
  const apts = aptsSnap.docs.map((d) =>
    serializeDoc<AppointmentRecord>(d.id, d.data())
  );
  const conflicts = detectScheduleConflicts({
    appointments: apts,
    leaves: [leaveDoc],
  });

  if (conflicts.length > 0 && !input.acknowledgeConflicts) {
    return { saved: false, conflicts, leave: null };
  }

  await leaveRef.set(leaveDoc);
  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.uid,
    actorName: actor.displayName,
    role,
    action: "doctor_leave.created",
    entityType: "DoctorLeave",
    entityId: leaveDoc.id,
    summary: `Added ${leaveDoc.type} block (${leaveDoc.startDate} to ${leaveDoc.endDate}): ${leaveDoc.reason}`,
  });

  return { saved: true, conflicts, leave: leaveDoc };
}

export async function removeDoctorLeave(
  actor: SchedulingActor,
  doctorId: string,
  leaveId: string
) {
  const role = mapAuthRoleToUserRole(actor.role);
  if (role === "dermatologist" && actor.doctorId && actor.doctorId !== doctorId) {
    throw new SchedulingStateError("FORBIDDEN", "Cannot remove another doctor's leave.", 403);
  }
  await clinicSubcollection(actor.clinicId, "doctors")
    .doc(doctorId)
    .collection("leave")
    .doc(leaveId)
    .update({ active: false });
}

// ==========================================
// Live Queue Board, Waitlist & Analytics
// ==========================================

export async function getLiveQueueBoard(
  actor: SchedulingActor,
  localDate?: string,
  branchId?: string
) {
  await ensureClinicSchedulingSeeded(actor.clinicId);
  const targetDate =
    localDate || formatDateInTz(new Date(), DEFAULT_CLINIC_TIMEZONE);

  const [aptsSnap, queueSnap] = await Promise.all([
    clinicSubcollection(actor.clinicId, "appointments")
      .where("localDate", "==", targetDate)
      .get(),
    clinicSubcollection(actor.clinicId, "queueEntries")
      .where("localDate", "==", targetDate)
      .get(),
  ]);

  let appointments = aptsSnap.docs.map((d) =>
    serializeDoc<AppointmentRecord>(d.id, d.data())
  );
  let entries = queueSnap.docs.map((d) =>
    serializeDoc<QueueEntry>(d.id, d.data())
  );

  if (branchId) {
    appointments = appointments.filter((a) => a.branchId === branchId);
    entries = entries.filter((e) => e.branchId === branchId);
  }

  entries.sort((a, b) => a.checkedInAt.localeCompare(b.checkedInAt));

  return {
    localDate: targetDate,
    summary: {
      totalToday: appointments.length,
      waitingCount: appointments.filter(
        (a) => a.status === "Pending" || a.status === "Confirmed"
      ).length,
      checkedInCount: appointments.filter((a) => a.status === "Checked In")
        .length,
      inConsultationCount: appointments.filter(
        (a) => a.status === "In Consultation"
      ).length,
      completedCount: appointments.filter((a) => a.status === "Completed")
        .length,
      noShowCount: appointments.filter((a) => a.status === "No Show").length,
    },
    queue: entries.filter((e) => e.status !== "Removed"),
  };
}

export async function computeSchedulingAnalytics(
  actor: SchedulingActor,
  filters: { branchId?: string; doctorId?: string; dateFrom?: string; dateTo?: string } = {}
) {
  await ensureClinicSchedulingSeeded(actor.clinicId);
  const [aptsSnap, catalog] = await Promise.all([
    clinicSubcollection(actor.clinicId, "appointments").get(),
    getSchedulingCatalog(actor.clinicId),
  ]);

  let appointments = aptsSnap.docs.map((d) =>
    serializeDoc<AppointmentRecord>(d.id, d.data())
  );
  if (filters.branchId) {
    appointments = appointments.filter((a) => a.branchId === filters.branchId);
  }
  if (filters.doctorId) {
    appointments = appointments.filter((a) => a.doctorId === filters.doctorId);
  }
  if (filters.dateFrom) {
    appointments = appointments.filter((a) => a.localDate >= filters.dateFrom!);
  }
  if (filters.dateTo) {
    appointments = appointments.filter((a) => a.localDate <= filters.dateTo!);
  }

  const totalBookings = appointments.length;
  const confirmedCount = appointments.filter(
    (a) =>
      a.status === "Confirmed" ||
      a.status === "Checked In" ||
      a.status === "In Consultation" ||
      a.status === "Completed"
  ).length;
  const completedCount = appointments.filter((a) => a.status === "Completed").length;
  const cancelledCount = appointments.filter((a) => a.status === "Cancelled").length;
  const noShowCount = appointments.filter((a) => a.status === "No Show").length;
  const rescheduledCount = appointments.filter((a) => a.rescheduleCount > 0).length;
  const walkInCount = appointments.filter((a) => a.isWalkIn).length;

  const pct = (num: number) =>
    totalBookings > 0 ? Number(((num / totalBookings) * 100).toFixed(1)) : 0;

  const uniqueDays = new Set(appointments.map((a) => a.localDate)).size;

  const byDoctor = catalog.allDoctors.map((doc) => {
    const docApts = appointments.filter((a) => a.doctorId === doc.id);
    const bookedMinutes = docApts
      .filter((a) => a.status !== "Cancelled")
      .reduce((acc, a) => acc + (a.durationMin || 0), 0);
    return {
      doctorId: doc.id,
      doctorName: doc.displayName,
      total: docApts.length,
      completed: docApts.filter((a) => a.status === "Completed").length,
      bookedMinutes,
    };
  });

  const byBranch = catalog.allBranches.map((br) => ({
    branchId: br.id,
    branchName: br.name,
    total: appointments.filter((a) => a.branchId === br.id).length,
  }));

  const byType = catalog.allAppointmentTypes.map((t) => ({
    typeId: t.id,
    typeName: t.name,
    total: appointments.filter((a) => a.appointmentTypeId === t.id).length,
  }));

  const hourCounts = new Map<string, number>();
  for (const a of appointments) {
    const label = a.localTimeLabel.split(":")[0] + " " + (a.localTimeLabel.endsWith("AM") ? "AM" : "PM");
    hourCounts.set(label, (hourCounts.get(label) ?? 0) + 1);
  }
  const peakHours = Array.from(hourCounts.entries())
    .map(([hourLabel, count]) => ({ hourLabel, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    totalBookings,
    confirmedCount,
    completedCount,
    cancelledCount,
    noShowCount,
    rescheduledCount,
    walkInCount,
    cancellationRatePct: pct(cancelledCount),
    noShowRatePct: pct(noShowCount),
    reschedulingRatePct: pct(rescheduledCount),
    averageDailyAppointments:
      uniqueDays > 0 ? Number((totalBookings / uniqueDays).toFixed(1)) : 0,
    byDoctor,
    byBranch,
    byType,
    peakHours,
  };
}

// ==========================================
// In-App Notifications (Doctor & Patient Sync)
// ==========================================

async function createAppNotification(
  input: Omit<AppNotification, "id" | "read" | "createdAt">
): Promise<AppNotification> {
  const ref = clinicSubcollection(input.clinicId, "notifications").doc();
  const doc: AppNotification = {
    ...input,
    id: ref.id,
    read: false,
    createdAt: nowIso(),
  };
  await ref.set(doc);
  return doc;
}

export async function listNotificationsForActor(
  actor: SchedulingActor
): Promise<AppNotification[]> {
  await ensureClinicSchedulingSeeded(actor.clinicId);
  const role = mapAuthRoleToUserRole(actor.role);
  const col = clinicSubcollection(actor.clinicId, "notifications");

  let docs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
  if (role === "patient") {
    const ids = await getAuthorizedPatientIdsForActor(actor);
    if (ids.length === 1) {
      docs = (await col.where("recipientId", "==", ids[0]!).get()).docs;
    } else if (ids.length > 1) {
      docs = (await col.where("recipientId", "in", ids.slice(0, 10)).get()).docs;
    }
  } else if (role === "dermatologist" && actor.doctorId) {
    docs = (await col.where("recipientId", "==", actor.doctorId).get()).docs;
  } else {
    docs = (await col.limit(40).get()).docs;
  }

  return docs
    .map((d) => serializeDoc<AppNotification>(d.id, d.data()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 25);
}

export async function markNotificationReadForActor(
  actor: SchedulingActor,
  notificationId?: string
): Promise<void> {
  const items = await listNotificationsForActor(actor);
  const col = clinicSubcollection(actor.clinicId, "notifications");
  const targets = notificationId
    ? items.filter((n) => n.id === notificationId && !n.read)
    : items.filter((n) => !n.read);

  await Promise.all(
    targets.map((n) => col.doc(n.id).update({ read: true }))
  );
}
