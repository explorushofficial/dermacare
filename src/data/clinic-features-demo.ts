import type { StepFrequency } from "@/lib/refill";
import type { RadarPriority, RadarTaskType } from "@/lib/radar";

export interface ClinicPatientRecord {
  id: string;
  clinicId: "dr-meera-patil-clinic";
  patientCode: string;
  fullName: string;
  age: number;
  gender: "Female" | "Male" | "Other";
  mobile: string;
  email: string;
  assignedDoctor: "Dr. Meera Patil";
  registeredAt: string;
  isNewThisMonth: boolean;
  allergies: string[];
  concerns: string[];
  activePlan?: {
    id: string;
    name: string;
    totalSessions: number;
    usedSessions: number;
    intervalDays: number;
    lastCompletedLabel: string;
    status: "active" | "completed" | "onHold";
  };
  consents: {
    clinicalPhotography: boolean;
    shareWithPatientPortal: boolean;
    marketingUse: boolean;
    communication: boolean;
    recordedAt?: string;
    textVersion?: string;
  };
  nextAppointmentLabel?: string;
  isDemo: true;
}

export interface ClinicPhotoRecord {
  id: string;
  patientId: string;
  viewType: "front" | "left" | "right" | "closeup";
  stageLabel: string;
  capturedAt: string;
  daysSinceBaseline: number;
  regionKey: string;
  consentId: string;
  sharedWithPatient: boolean;
  sharedAt?: string;
  sharedBy?: string;
  progressNote: string;
  status: "uploaded" | "reviewed" | "approved";
  visualTone: "baseline" | "mid" | "improved" | "scalp";
  lesionIntensity: "moderate" | "mild" | "minimal";
  isDemo: true;
}

export interface FaceBodyObservation {
  id: string;
  patientId: string;
  mapType: "face" | "body";
  regionKey: string;
  regionLabel: string;
  condition: string;
  severity: "mild" | "moderate" | "severe";
  clinicalNote: string;
  patientNote: string;
  sharedWithPatient: boolean;
  status: "draft" | "final";
  recordedAt: string;
  isDemo: true;
}

export interface RoutineStepRecord {
  order: number;
  productName: string;
  category: "Cleanser" | "Treatment" | "Moisturizer" | "Sunscreen" | "Scalp Serum";
  quantityPerUse: number;
  quantityUnit: string;
  instructions: string;
  frequency: StepFrequency;
  productSizeAmount?: number;
  productSizeUnit?: string;
  doctorNotes?: string;
}

export interface PatientRoutineRecord {
  id: string;
  patientId: string;
  period: "AM" | "PM";
  status: "draft" | "published" | "archived";
  version: number;
  startDateIso: string;
  durationDays: number;
  doctorInstructions: string;
  steps: RoutineStepRecord[];
  publishedAt?: string;
  isDemo: true;
}

export interface RefillReminderRecord {
  id: string;
  patientId: string;
  patientName: string;
  routineId: string;
  stepOrder: number;
  productName: string;
  status:
    | "scheduled"
    | "due"
    | "patientConfirmedNeeded"
    | "patientDeclined"
    | "clinicReviewed"
    | "reordered";
  clinicNote?: string;
  isDemo: true;
}

export interface ContactAttemptRecord {
  id: string;
  taskId: string;
  at: string;
  channel: "call" | "whatsapp" | "sms" | "email" | "inPerson";
  outcome: "reached" | "noAnswer" | "wrongNumber" | "callbackRequested";
  note: string;
  loggedBy: string;
  deliveryVerified: false;
}

export interface FollowUpTaskRecord {
  id: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  mobile: string;
  type: RadarTaskType;
  dedupeKey: string;
  treatmentOrPackage: string;
  lastAppointmentDate: string;
  lastCompletedSession: string;
  remainingSessionsLabel: string;
  expectedNextSession: string;
  daysOverdue: number;
  priority: RadarPriority;
  assignedTo: string;
  status: "pending" | "contacted" | "completed" | "unableToReach";
  nextFollowUpDate?: string;
  notes: string;
  attempts: ContactAttemptRecord[];
  isDemo: true;
}

export interface ClinicAppointmentItem {
  id: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  timeLabel: string;
  durationMin: number;
  serviceName: string;
  visitType: "In-Clinic" | "Online" | "Walk-In" | "Follow-up";
  status: "Pending" | "Confirmed" | "Checked In" | "In Consultation" | "Completed";
  operationalNote: string;
  clinicalSummary?: string;
  isDemo: true;
}

export const CLINIC_DEMO_PATIENTS: ClinicPatientRecord[] = [
  {
    id: "pat_1",
    clinicId: "dr-meera-patil-clinic",
    patientCode: "PT-2026-000412",
    fullName: "Kavya Nair",
    age: 26,
    gender: "Female",
    mobile: "+91 98450 21904",
    email: "kavya.nair@example.in",
    assignedDoctor: "Dr. Meera Patil",
    registeredAt: "18 Oct 2026",
    isNewThisMonth: true,
    allergies: ["Sulfa drugs"],
    concerns: ["Inflammatory Acne", "Post-Acne Marks"],
    activePlan: {
      id: "plan_1",
      name: "Salicylic Peel & Acne Control (6 Sessions)",
      totalSessions: 6,
      usedSessions: 3,
      intervalDays: 14,
      lastCompletedLabel: "28 Nov 2026",
      status: "active",
    },
    consents: {
      clinicalPhotography: true,
      shareWithPatientPortal: true,
      marketingUse: false,
      communication: true,
      recordedAt: "18 Oct 2026",
      textVersion: "v2.1-DPDP",
    },
    nextAppointmentLabel: "16 Dec 2026, 10:30 AM",
    isDemo: true,
  },
  {
    id: "pat_2",
    clinicId: "dr-meera-patil-clinic",
    patientCode: "PT-2026-000411",
    fullName: "Siddharth Rao",
    age: 34,
    gender: "Male",
    mobile: "+91 99001 44512",
    email: "siddharth.rao@example.in",
    assignedDoctor: "Dr. Meera Patil",
    registeredAt: "12 Nov 2026",
    isNewThisMonth: true,
    allergies: [],
    concerns: ["Androgenetic Alopecia", "Crown Thinning"],
    activePlan: {
      id: "plan_2",
      name: "Hair Density & PRP Protocol (4 Sessions)",
      totalSessions: 4,
      usedSessions: 2,
      intervalDays: 21,
      lastCompletedLabel: "08 Nov 2026",
      status: "active",
    },
    consents: {
      clinicalPhotography: true,
      shareWithPatientPortal: false,
      marketingUse: false,
      communication: true,
      recordedAt: "12 Nov 2026",
      textVersion: "v2.1-DPDP",
    },
    isDemo: true,
  },
  {
    id: "pat_3",
    clinicId: "dr-meera-patil-clinic",
    patientCode: "PT-2026-000409",
    fullName: "Priya Venkatesh",
    age: 31,
    gender: "Female",
    mobile: "+91 97412 88320",
    email: "priya.v@example.in",
    assignedDoctor: "Dr. Meera Patil",
    registeredAt: "01 Dec 2026",
    isNewThisMonth: true,
    allergies: ["Benzoyl Peroxide (mild irritation)"],
    concerns: ["Melasma", "Sun Tanning"],
    activePlan: {
      id: "plan_3",
      name: "Mandelic Brightening Peel (4 Sessions)",
      totalSessions: 4,
      usedSessions: 1,
      intervalDays: 14,
      lastCompletedLabel: "01 Dec 2026",
      status: "active",
    },
    consents: {
      clinicalPhotography: false,
      shareWithPatientPortal: false,
      marketingUse: false,
      communication: true,
    },
    nextAppointmentLabel: "15 Dec 2026, 12:15 PM",
    isDemo: true,
  },
  {
    id: "pat_4",
    clinicId: "dr-meera-patil-clinic",
    patientCode: "PT-2026-000398",
    fullName: "Arjun Menon",
    age: 42,
    gender: "Male",
    mobile: "+91 98802 65119",
    email: "arjun.menon@example.in",
    assignedDoctor: "Dr. Meera Patil",
    registeredAt: "10 Sep 2026",
    isNewThisMonth: false,
    allergies: [],
    concerns: ["Plaque Psoriasis", "Scalp Scaling"],
    consents: {
      clinicalPhotography: true,
      shareWithPatientPortal: true,
      marketingUse: false,
      communication: true,
      recordedAt: "10 Sep 2026",
      textVersion: "v2.1-DPDP",
    },
    isDemo: true,
  },
];

export const CLINIC_DEMO_PHOTOS: ClinicPhotoRecord[] = [
  {
    id: "ph_1",
    patientId: "pat_1",
    viewType: "front",
    stageLabel: "Baseline (Week 0)",
    capturedAt: "2026-10-18",
    daysSinceBaseline: 0,
    regionKey: "face-full",
    consentId: "con_pat1_photo",
    sharedWithPatient: true,
    sharedAt: "2026-10-18",
    sharedBy: "Dr. Meera Patil",
    progressNote: "Baseline frontal documentation before acne regimen.",
    status: "approved",
    visualTone: "baseline",
    lesionIntensity: "moderate",
    isDemo: true,
  },
  {
    id: "ph_2",
    patientId: "pat_1",
    viewType: "left",
    stageLabel: "Baseline (Week 0)",
    capturedAt: "2026-10-18",
    daysSinceBaseline: 0,
    regionKey: "cheek-left",
    consentId: "con_pat1_photo",
    sharedWithPatient: true,
    sharedAt: "2026-10-18",
    sharedBy: "Dr. Meera Patil",
    progressNote: "Left cheek active papules documented.",
    status: "approved",
    visualTone: "baseline",
    lesionIntensity: "moderate",
    isDemo: true,
  },
  {
    id: "ph_3",
    patientId: "pat_1",
    viewType: "right",
    stageLabel: "Week 4 Review",
    capturedAt: "2026-11-15",
    daysSinceBaseline: 28,
    regionKey: "cheek-right",
    consentId: "con_pat1_photo",
    sharedWithPatient: false,
    progressNote: "Internal clinical follow-up: fewer erythematous papules.",
    status: "reviewed",
    visualTone: "mid",
    lesionIntensity: "mild",
    isDemo: true,
  },
  {
    id: "ph_4",
    patientId: "pat_1",
    viewType: "front",
    stageLabel: "Week 8 (Post-Session 3)",
    capturedAt: "2026-12-10",
    daysSinceBaseline: 53,
    regionKey: "face-full",
    consentId: "con_pat1_photo",
    sharedWithPatient: true,
    sharedAt: "2026-12-10",
    sharedBy: "Dr. Meera Patil",
    progressNote:
      "Reduced active inflammation across cheeks and jawline; continue barrier sunscreen.",
    status: "approved",
    visualTone: "improved",
    lesionIntensity: "minimal",
    isDemo: true,
  },
  {
    id: "ph_5",
    patientId: "pat_2",
    viewType: "closeup",
    stageLabel: "Baseline Scalp",
    capturedAt: "2026-11-12",
    daysSinceBaseline: 0,
    regionKey: "scalp-crown",
    consentId: "con_pat2_photo",
    sharedWithPatient: false,
    progressNote: "Baseline vertex density mapping prior to PRP session 1.",
    status: "reviewed",
    visualTone: "scalp",
    lesionIntensity: "moderate",
    isDemo: true,
  },
];

export const CLINIC_DEMO_OBSERVATIONS: FaceBodyObservation[] = [
  {
    id: "obs_1",
    patientId: "pat_1",
    mapType: "face",
    regionKey: "cheek-left",
    regionLabel: "Left Cheek",
    condition: "Inflammatory Acne",
    severity: "moderate",
    clinicalNote: "6–8 erythematous papules; post-inflammatory erythema resolving.",
    patientNote: "Inflammation calming well; avoid picking lesions.",
    sharedWithPatient: true,
    status: "final",
    recordedAt: "10 Dec 2026",
    isDemo: true,
  },
  {
    id: "obs_2",
    patientId: "pat_1",
    mapType: "face",
    regionKey: "jawline",
    regionLabel: "Jawline",
    condition: "Comedonal Congestion",
    severity: "mild",
    clinicalNote: "Closed comedones; monitor response to evening retinoid.",
    patientNote: "Continue pea-sized evening application.",
    sharedWithPatient: true,
    status: "final",
    recordedAt: "10 Dec 2026",
    isDemo: true,
  },
  {
    id: "obs_3",
    patientId: "pat_2",
    mapType: "face",
    regionKey: "scalp-crown",
    regionLabel: "Scalp Crown",
    condition: "Miniaturization",
    severity: "moderate",
    clinicalNote: "Internal trichoscopy note: mild perifollicular scaling.",
    patientNote: "",
    sharedWithPatient: false,
    status: "draft",
    recordedAt: "08 Nov 2026",
    isDemo: true,
  },
];

export const CLINIC_DEMO_ROUTINES: PatientRoutineRecord[] = [
  {
    id: "rt_pat1_am_v2",
    patientId: "pat_1",
    period: "AM",
    status: "published",
    version: 2,
    startDateIso: "2026-11-20",
    durationDays: 60,
    doctorInstructions:
      "Apply on clean, pat-dried skin. Reapply sunscreen every 3 hours when outdoors.",
    publishedAt: "2026-11-20",
    steps: [
      {
        order: 1,
        productName: "Gentle Ceramide Cleanser",
        category: "Cleanser",
        quantityPerUse: 2,
        quantityUnit: "mL",
        instructions: "Massage gently for 30 seconds and rinse with lukewarm water.",
        frequency: { kind: "daily" },
        productSizeAmount: 100,
        productSizeUnit: "mL",
        doctorNotes: "Non-foaming barrier-safe wash (demo example)",
      },
      {
        order: 2,
        productName: "Niacinamide 5% Barrier Serum",
        category: "Treatment",
        quantityPerUse: 0.5,
        quantityUnit: "mL",
        instructions: "Pat 3–4 drops across cheeks and T-zone before moisturizer.",
        frequency: { kind: "daily" },
        productSizeAmount: 30,
        productSizeUnit: "mL",
      },
      {
        order: 3,
        productName: "Non-Comedogenic Gel Sunscreen SPF 50",
        category: "Sunscreen",
        quantityPerUse: 1.5,
        quantityUnit: "mL",
        instructions: "Two-finger rule over face and neck 15 minutes before sun exposure.",
        frequency: { kind: "daily" },
        productSizeAmount: 50,
        productSizeUnit: "mL",
      },
    ],
    isDemo: true,
  },
  {
    id: "rt_pat1_pm_v2",
    patientId: "pat_1",
    period: "PM",
    status: "published",
    version: 2,
    startDateIso: "2026-11-20",
    durationDays: 60,
    doctorInstructions:
      "Use moisturizer buffering if mild dryness occurs; avoid sulfa-containing washes.",
    publishedAt: "2026-11-20",
    steps: [
      {
        order: 1,
        productName: "Gentle Ceramide Cleanser",
        category: "Cleanser",
        quantityPerUse: 2,
        quantityUnit: "mL",
        instructions: "Cleanse gently in the evening to remove sunscreen.",
        frequency: { kind: "daily" },
        productSizeAmount: 100,
        productSizeUnit: "mL",
      },
      {
        order: 2,
        productName: "Adapalene 0.1% Gel (Pea-Sized)",
        category: "Treatment",
        quantityPerUse: 0.5,
        quantityUnit: "g",
        instructions: "Apply thin pea-sized layer over dry skin on alternate nights.",
        frequency: { kind: "everyNDays", n: 2 },
        productSizeAmount: 15,
        productSizeUnit: "g",
        doctorNotes: "Sulfa-free regimen verified against allergy profile.",
      },
      {
        order: 3,
        productName: "Soothing Barrier Cream",
        category: "Moisturizer",
        quantityPerUse: 1,
        quantityUnit: "mL",
        instructions: "Apply evenly over face and jawline.",
        frequency: { kind: "daily" },
        productSizeAmount: 50,
        productSizeUnit: "mL",
      },
    ],
    isDemo: true,
  },
];

export const CLINIC_DEMO_REFILLS: RefillReminderRecord[] = [
  {
    id: "ref_1",
    patientId: "pat_1",
    patientName: "Kavya Nair",
    routineId: "rt_pat1_am_v2",
    stepOrder: 3,
    productName: "Non-Comedogenic Gel Sunscreen SPF 50",
    status: "patientConfirmedNeeded",
    clinicNote: "Patient tapped 'I need a refill' in portal preview",
    isDemo: true,
  },
  {
    id: "ref_2",
    patientId: "pat_1",
    patientName: "Kavya Nair",
    routineId: "rt_pat1_am_v2",
    stepOrder: 1,
    productName: "Gentle Ceramide Cleanser",
    status: "due",
    isDemo: true,
  },
];

export const CLINIC_DEMO_RADAR_TASKS: FollowUpTaskRecord[] = [
  {
    id: "rad_1",
    patientId: "pat_2",
    patientName: "Siddharth Rao",
    patientCode: "PT-2026-000411",
    mobile: "+91 99001 44512",
    type: "overdueSession",
    dedupeKey: "pat_2:overdueSession:plan_2",
    treatmentOrPackage: "Hair Density & PRP Protocol (4 Sessions)",
    lastAppointmentDate: "08 Nov 2026",
    lastCompletedSession: "Session 2 (08 Nov 2026)",
    remainingSessionsLabel: "2 of 4 left",
    expectedNextSession: "29 Nov 2026",
    daysOverdue: 11,
    priority: "high",
    assignedTo: "Anjali Rao (Front Desk)",
    status: "pending",
    notes: "Interval is 21 days; no future appointment booked.",
    attempts: [
      {
        id: "att_1",
        taskId: "rad_1",
        at: "10 Dec 2026, 04:15 PM",
        channel: "call",
        outcome: "noAnswer",
        note: "Phone rang twice, no pickup. Try morning slot.",
        loggedBy: "Anjali Rao",
        deliveryVerified: false,
      },
    ],
    isDemo: true,
  },
  {
    id: "rad_2",
    patientId: "pat_4",
    patientName: "Arjun Menon",
    patientCode: "PT-2026-000398",
    mobile: "+91 98802 65119",
    type: "inactive",
    dedupeKey: "pat_4:inactive:cycle1",
    treatmentOrPackage: "Psoriasis Maintenance Care",
    lastAppointmentDate: "12 Oct 2026",
    lastCompletedSession: "Review Consultation",
    remainingSessionsLabel: "Maintenance",
    expectedNextSession: "26 Nov 2026",
    daysOverdue: 17,
    priority: "high",
    assignedTo: "Dr. Meera Patil",
    status: "contacted",
    nextFollowUpDate: "2026-12-16",
    notes: "Patient requested callback after lab panel completes.",
    attempts: [
      {
        id: "att_2",
        taskId: "rad_2",
        at: "11 Dec 2026, 11:20 AM",
        channel: "whatsapp",
        outcome: "callbackRequested",
        note: "Manual WhatsApp follow-up logged; asked to book Tuesday morning.",
        loggedBy: "Anjali Rao",
        deliveryVerified: false,
      },
    ],
    isDemo: true,
  },
  {
    id: "rad_3",
    patientId: "pat_3",
    patientName: "Priya Venkatesh",
    patientCode: "PT-2026-000409",
    mobile: "+91 97412 88320",
    type: "pendingReview",
    dedupeKey: "pat_3:pendingReview:plan_3",
    treatmentOrPackage: "Mandelic Brightening Peel (4 Sessions)",
    lastAppointmentDate: "01 Dec 2026",
    lastCompletedSession: "Session 1 (01 Dec 2026)",
    remainingSessionsLabel: "3 of 4 left",
    expectedNextSession: "15 Dec 2026",
    daysOverdue: 2,
    priority: "low",
    assignedTo: "Anjali Rao (Front Desk)",
    status: "pending",
    notes: "Confirm pre-peel sunscreen adherence before Session 2.",
    attempts: [],
    isDemo: true,
  },
];

export const CLINIC_MESSAGE_TEMPLATES = [
  {
    id: "tpl_followup",
    name: "Standard Follow-up Check-in",
    body: "Hello {{patientFirstName}}, this is Dermacare Skin & Hair Clinic (Dr. Meera Patil). We hope you are doing well and wanted to check in regarding your upcoming follow-up. Please reply or call +91 80 4123 8890 if you would like assistance booking your next slot.",
  },
  {
    id: "tpl_missed",
    name: "Missed Appointment Reschedule",
    body: "Hello {{patientFirstName}}, we missed seeing you at Dermacare Clinic for your scheduled visit. Whenever you are ready, contact us at +91 80 4123 8890 and our desk will gladly help reschedule with Dr. Meera Patil.",
  },
];

export const CLINIC_TODAY_APPOINTMENTS: ClinicAppointmentItem[] = [
  {
    id: "capt_1",
    patientId: "pat_1",
    patientName: "Kavya Nair",
    patientCode: "PT-2026-000412",
    timeLabel: "10:15 AM",
    durationMin: 30,
    serviceName: "Acne Follow-up & Skin Journey Review",
    visitType: "In-Clinic",
    status: "In Consultation",
    operationalNote: "Room 1 · Checked in on time",
    clinicalSummary: "Sulfa allergy on file · Week 8 photo comparison ready",
    isDemo: true,
  },
  {
    id: "capt_2",
    patientId: "pat_3",
    patientName: "Priya Venkatesh",
    patientCode: "PT-2026-000409",
    timeLabel: "11:15 AM",
    durationMin: 30,
    serviceName: "Mandelic Peel — Session 2 of 4",
    visitType: "In-Clinic",
    status: "Checked In",
    operationalNote: "Waiting area · Needs photography consent before photos",
    clinicalSummary: "Benzoyl peroxide sensitivity noted",
    isDemo: true,
  },
  {
    id: "capt_3",
    patientId: "pat_2",
    patientName: "Siddharth Rao",
    patientCode: "PT-2026-000411",
    timeLabel: "12:00 PM",
    durationMin: 20,
    serviceName: "Hair Loss & PRP Session Planning",
    visitType: "Online",
    status: "Confirmed",
    operationalNote: "Confirmed video link",
    clinicalSummary: "Crown thinning assessment",
    isDemo: true,
  },
  {
    id: "capt_4",
    patientId: "pat_4",
    patientName: "Arjun Menon",
    patientCode: "PT-2026-000398",
    timeLabel: "04:30 PM",
    durationMin: 20,
    serviceName: "Psoriasis Maintenance Review",
    visitType: "Follow-up",
    status: "Pending",
    operationalNote: "Awaiting confirmation",
    clinicalSummary: "Scalp & plaque review",
    isDemo: true,
  },
];
