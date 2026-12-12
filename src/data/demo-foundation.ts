import type { UserRole } from "@/config/permissions";

export type AppointmentStatus =
  | "Pending"
  | "Confirmed"
  | "Checked In"
  | "In Consultation"
  | "Completed"
  | "Cancelled"
  | "No Show";

export type FollowUpStatus = "pending" | "overdue" | "done" | "cancelled";

export interface DemoClinic {
  id: string;
  name: string;
  branchName: string;
  city: string;
  phone: string;
  gstin: string;
  timezone: "Asia/Kolkata";
  isDemo: true;
}

export interface DemoDoctor {
  id: string;
  clinicId: string;
  displayName: string;
  qualifications: string[];
  specializations: string[];
  registrationNo?: string;
  verificationStatus: "verified" | "pending";
  feePaise: number;
  isDemo: true;
}

export interface DemoPatient {
  id: string;
  clinicId: string;
  patientCode: string;
  fullName: string;
  age: number;
  gender: "Female" | "Male" | "Other";
  mobile: string;
  email?: string;
  assignedDoctorId: string;
  assignedDoctorName: string;
  registeredAt: string;
  isNewThisMonth: boolean;
  allergies: string[];
  primaryConcern?: string;
  status: "Active" | "Inactive";
  isDemo: true;
}

export interface DemoAppointment {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  doctorId: string;
  doctorName: string;
  timeLabel: string;
  durationMin: number;
  serviceName: string;
  visitType: "In-Clinic" | "Walk-In" | "Follow-up";
  tokenNo?: string;
  status: AppointmentStatus;
  clinicalSummary?: string;
  operationalNote?: string;
  isDemo: true;
}

export interface DemoFollowUp {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  dueDateLabel: string;
  reason: string;
  assignedTo: string;
  status: FollowUpStatus;
  channelPreference: "WhatsApp" | "SMS" | "Email";
  isDemo: true;
}

export interface DemoActivityItem {
  id: string;
  clinicId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  target: string;
  timestampLabel: string;
  category: "appointment" | "patient" | "followup" | "clinical" | "system";
  isDemo: true;
}

export interface DemoNotification {
  id: string;
  clinicId: string;
  title: string;
  body: string;
  timeAgo: string;
  read: boolean;
  href: string;
  isDemo: true;
}

export interface AnalyticsBucket {
  label: string;
  completed: number;
  scheduled: number;
  cancelled: number;
}

export const DEMO_CLINICS: DemoClinic[] = [
  {
    id: "clinic_aarogya_blr",
    name: "Aarogya Skin & Hair Clinic",
    branchName: "Indiranagar, Bengaluru",
    city: "Bengaluru",
    phone: "+91 80 4123 8890",
    gstin: "29AABCA1234F1Z5",
    timezone: "Asia/Kolkata",
    isDemo: true,
  },
  {
    id: "clinic_nirmala_pune",
    name: "Nirmala Dermacare",
    branchName: "Kothrud, Pune",
    city: "Pune",
    phone: "+91 20 2546 7710",
    gstin: "27AAACN5678K1Z2",
    timezone: "Asia/Kolkata",
    isDemo: true,
  },
];

export const DEMO_DOCTORS: DemoDoctor[] = [
  {
    id: "doc_meera",
    clinicId: "clinic_aarogya_blr",
    displayName: "Dr. Meera Patil",
    qualifications: ["MBBS", "MD (Dermatology, Venereology & Leprosy)"],
    specializations: ["Acne & Scars", "Pigmentation", "Clinical Dermatology"],
    registrationNo: "KMC-89412",
    verificationStatus: "verified",
    feePaise: 80000,
    isDemo: true,
  },
  {
    id: "doc_rohan",
    clinicId: "clinic_aarogya_blr",
    displayName: "Dr. Rohan Deshmukh",
    qualifications: ["MBBS", "DDVL"],
    specializations: ["Trichology", "Laser Procedures", "PRP"],
    verificationStatus: "pending",
    feePaise: 70000,
    isDemo: true,
  },
  {
    id: "doc_ananya",
    clinicId: "clinic_nirmala_pune",
    displayName: "Dr. Ananya Joshi",
    qualifications: ["MBBS", "MD (Dermatology)"],
    specializations: ["Eczema & Psoriasis", "Pediatric Dermatology"],
    registrationNo: "MMC-2019-4410",
    verificationStatus: "verified",
    feePaise: 75000,
    isDemo: true,
  },
];

export const DEMO_PATIENTS: DemoPatient[] = [
  {
    id: "pat_1",
    clinicId: "clinic_aarogya_blr",
    patientCode: "PT-2026-000412",
    fullName: "Kavya Nair",
    age: 26,
    gender: "Female",
    mobile: "+91 98450 21904",
    email: "kavya.nair@example.in",
    assignedDoctorId: "doc_meera",
    assignedDoctorName: "Dr. Meera Patil",
    registeredAt: "Today, 09:15 AM",
    isNewThisMonth: true,
    allergies: ["Sulfa drugs"],
    primaryConcern: "Inflammatory Acne",
    status: "Active",
    isDemo: true,
  },
  {
    id: "pat_2",
    clinicId: "clinic_aarogya_blr",
    patientCode: "PT-2026-000411",
    fullName: "Siddharth Rao",
    age: 34,
    gender: "Male",
    mobile: "+91 99001 44512",
    email: "siddharth.rao@example.in",
    assignedDoctorId: "doc_rohan",
    assignedDoctorName: "Dr. Rohan Deshmukh",
    registeredAt: "Today, 08:50 AM",
    isNewThisMonth: true,
    allergies: [],
    primaryConcern: "Androgenetic Alopecia",
    status: "Active",
    isDemo: true,
  },
  {
    id: "pat_3",
    clinicId: "clinic_aarogya_blr",
    patientCode: "PT-2026-000409",
    fullName: "Priya Venkatesh",
    age: 31,
    gender: "Female",
    mobile: "+91 97412 88320",
    assignedDoctorId: "doc_meera",
    assignedDoctorName: "Dr. Meera Patil",
    registeredAt: "Yesterday",
    isNewThisMonth: true,
    allergies: ["Benzoyl Peroxide (mild irritation)"],
    primaryConcern: "Melasma & Sun Tanning",
    status: "Active",
    isDemo: true,
  },
  {
    id: "pat_4",
    clinicId: "clinic_aarogya_blr",
    patientCode: "PT-2026-000398",
    fullName: "Arjun Menon",
    age: 42,
    gender: "Male",
    mobile: "+91 98802 65119",
    assignedDoctorId: "doc_meera",
    assignedDoctorName: "Dr. Meera Patil",
    registeredAt: "10 Dec 2026",
    isNewThisMonth: true,
    allergies: [],
    primaryConcern: "Plaque Psoriasis",
    status: "Active",
    isDemo: true,
  },
  {
    id: "pat_5",
    clinicId: "clinic_aarogya_blr",
    patientCode: "PT-2026-000374",
    fullName: "Neha Sharma",
    age: 29,
    gender: "Female",
    mobile: "+91 96114 30982",
    assignedDoctorId: "doc_rohan",
    assignedDoctorName: "Dr. Rohan Deshmukh",
    registeredAt: "18 Nov 2026",
    isNewThisMonth: false,
    allergies: ["Topical Lidocaine"],
    primaryConcern: "Post-Acne Scarring (Microneedling)",
    status: "Active",
    isDemo: true,
  },
  {
    id: "pat_6",
    clinicId: "clinic_aarogya_blr",
    patientCode: "PT-2026-000341",
    fullName: "Vikram Hegde",
    age: 48,
    gender: "Male",
    mobile: "+91 94480 77213",
    assignedDoctorId: "doc_meera",
    assignedDoctorName: "Dr. Meera Patil",
    registeredAt: "04 Oct 2026",
    isNewThisMonth: false,
    allergies: [],
    primaryConcern: "Atopic Eczema",
    status: "Active",
    isDemo: true,
  },
  {
    id: "pat_7",
    clinicId: "clinic_nirmala_pune",
    patientCode: "PT-2026-000189",
    fullName: "Sneha Kulkarni",
    age: 27,
    gender: "Female",
    mobile: "+91 98220 51093",
    assignedDoctorId: "doc_ananya",
    assignedDoctorName: "Dr. Ananya Joshi",
    registeredAt: "Today, 09:30 AM",
    isNewThisMonth: true,
    allergies: [],
    primaryConcern: "Perioral Dermatitis",
    status: "Active",
    isDemo: true,
  },
  {
    id: "pat_8",
    clinicId: "clinic_nirmala_pune",
    patientCode: "PT-2026-000185",
    fullName: "Omkar Patil",
    age: 36,
    gender: "Male",
    mobile: "+91 97650 19844",
    assignedDoctorId: "doc_ananya",
    assignedDoctorName: "Dr. Ananya Joshi",
    registeredAt: "09 Dec 2026",
    isNewThisMonth: true,
    allergies: ["Amoxicillin"],
    primaryConcern: "Tinea Corporis",
    status: "Active",
    isDemo: true,
  },
];

export const DEMO_APPOINTMENTS: DemoAppointment[] = [
  {
    id: "apt_101",
    clinicId: "clinic_aarogya_blr",
    patientId: "pat_6",
    patientName: "Vikram Hegde",
    patientCode: "PT-2026-000341",
    doctorId: "doc_meera",
    doctorName: "Dr. Meera Patil",
    timeLabel: "09:30 AM",
    durationMin: 20,
    serviceName: "Eczema Review Consultation",
    visitType: "Follow-up",
    status: "Completed",
    clinicalSummary: "Flare-up settled on emollient regimen",
    operationalNote: "Checked out at desk",
    isDemo: true,
  },
  {
    id: "apt_102",
    clinicId: "clinic_aarogya_blr",
    patientId: "pat_1",
    patientName: "Kavya Nair",
    patientCode: "PT-2026-000412",
    doctorId: "doc_meera",
    doctorName: "Dr. Meera Patil",
    timeLabel: "10:15 AM",
    durationMin: 30,
    serviceName: "Acne Consultation",
    visitType: "In-Clinic",
    status: "In Consultation",
    clinicalSummary: "Grade II inflammatory acne, sulfa allergy noted",
    operationalNote: "Room 1",
    isDemo: true,
  },
  {
    id: "apt_103",
    clinicId: "clinic_aarogya_blr",
    patientId: "pat_5",
    patientName: "Neha Sharma",
    patientCode: "PT-2026-000374",
    doctorId: "doc_rohan",
    doctorName: "Dr. Rohan Deshmukh",
    timeLabel: "10:45 AM",
    durationMin: 45,
    serviceName: "Microneedling — Session 3 of 6",
    visitType: "In-Clinic",
    status: "Checked In",
    clinicalSummary: "Photography & treatment consent on file",
    operationalNote: "Waiting area — numbing cream timer",
    isDemo: true,
  },
  {
    id: "apt_104",
    clinicId: "clinic_aarogya_blr",
    patientId: "pat_2",
    patientName: "Siddharth Rao",
    patientCode: "PT-2026-000411",
    doctorId: "doc_rohan",
    doctorName: "Dr. Rohan Deshmukh",
    timeLabel: "11:30 AM",
    durationMin: 20,
    serviceName: "Hair Loss Assessment",
    visitType: "Walk-In",
    tokenNo: "W-04",
    status: "Checked In",
    clinicalSummary: "Crown thinning, family history review",
    operationalNote: "Walk-in token W-04",
    isDemo: true,
  },
  {
    id: "apt_105",
    clinicId: "clinic_aarogya_blr",
    patientId: "pat_3",
    patientName: "Priya Venkatesh",
    patientCode: "PT-2026-000409",
    doctorId: "doc_meera",
    doctorName: "Dr. Meera Patil",
    timeLabel: "12:15 PM",
    durationMin: 30,
    serviceName: "Chemical Peel — Session 2 of 4",
    visitType: "In-Clinic",
    status: "Confirmed",
    clinicalSummary: "Glycolic peel tolerance check",
    operationalNote: "Confirmed via WhatsApp",
    isDemo: true,
  },
  {
    id: "apt_106",
    clinicId: "clinic_aarogya_blr",
    patientId: "pat_4",
    patientName: "Arjun Menon",
    patientCode: "PT-2026-000398",
    doctorId: "doc_meera",
    doctorName: "Dr. Meera Patil",
    timeLabel: "04:00 PM",
    durationMin: 20,
    serviceName: "Psoriasis Follow-up",
    visitType: "Follow-up",
    status: "Pending",
    clinicalSummary: "PASI check & topical review",
    operationalNote: "Awaiting confirmation",
    isDemo: true,
  },
  {
    id: "apt_201",
    clinicId: "clinic_nirmala_pune",
    patientId: "pat_7",
    patientName: "Sneha Kulkarni",
    patientCode: "PT-2026-000189",
    doctorId: "doc_ananya",
    doctorName: "Dr. Ananya Joshi",
    timeLabel: "10:30 AM",
    durationMin: 25,
    serviceName: "Dermatology Consultation",
    visitType: "In-Clinic",
    status: "Checked In",
    clinicalSummary: "Perioral erythema evaluation",
    operationalNote: "Desk verified",
    isDemo: true,
  },
  {
    id: "apt_202",
    clinicId: "clinic_nirmala_pune",
    patientId: "pat_8",
    patientName: "Omkar Patil",
    patientCode: "PT-2026-000185",
    doctorId: "doc_ananya",
    doctorName: "Dr. Ananya Joshi",
    timeLabel: "11:45 AM",
    durationMin: 20,
    serviceName: "Fungal Follow-up",
    visitType: "Follow-up",
    status: "Confirmed",
    clinicalSummary: "4-week antifungal reassessment",
    operationalNote: "Confirmed",
    isDemo: true,
  },
];

export const DEMO_FOLLOWUPS: DemoFollowUp[] = [
  {
    id: "fu_1",
    clinicId: "clinic_aarogya_blr",
    patientId: "pat_3",
    patientName: "Priya Venkatesh",
    patientCode: "PT-2026-000409",
    dueDateLabel: "Today",
    reason: "Post-peel sun protection & erythema check",
    assignedTo: "Dr. Meera Patil",
    status: "pending",
    channelPreference: "WhatsApp",
    isDemo: true,
  },
  {
    id: "fu_2",
    clinicId: "clinic_aarogya_blr",
    patientId: "pat_5",
    patientName: "Neha Sharma",
    patientCode: "PT-2026-000374",
    dueDateLabel: "Yesterday (Overdue)",
    reason: "Schedule Microneedling Session 4",
    assignedTo: "Front Desk",
    status: "overdue",
    channelPreference: "WhatsApp",
    isDemo: true,
  },
  {
    id: "fu_3",
    clinicId: "clinic_aarogya_blr",
    patientId: "pat_4",
    patientName: "Arjun Menon",
    patientCode: "PT-2026-000398",
    dueDateLabel: "15 Dec 2026",
    reason: "Liver panel lab report review",
    assignedTo: "Dr. Meera Patil",
    status: "pending",
    channelPreference: "Email",
    isDemo: true,
  },
  {
    id: "fu_4",
    clinicId: "clinic_aarogya_blr",
    patientId: "pat_6",
    patientName: "Vikram Hegde",
    patientCode: "PT-2026-000341",
    dueDateLabel: "19 Dec 2026",
    reason: "Maintenance barrier cream check-in",
    assignedTo: "Dr. Meera Patil",
    status: "pending",
    channelPreference: "SMS",
    isDemo: true,
  },
  {
    id: "fu_5",
    clinicId: "clinic_nirmala_pune",
    patientId: "pat_8",
    patientName: "Omkar Patil",
    patientCode: "PT-2026-000185",
    dueDateLabel: "Today",
    reason: "KOH smear clearance check",
    assignedTo: "Dr. Ananya Joshi",
    status: "pending",
    channelPreference: "WhatsApp",
    isDemo: true,
  },
];

export const DEMO_ANALYTICS_BY_CLINIC: Record<
  string,
  Record<"7d" | "14d" | "30d", AnalyticsBucket[]>
> = {
  clinic_aarogya_blr: {
    "7d": [
      { label: "Mon", completed: 14, scheduled: 16, cancelled: 1 },
      { label: "Tue", completed: 18, scheduled: 20, cancelled: 2 },
      { label: "Wed", completed: 15, scheduled: 17, cancelled: 1 },
      { label: "Thu", completed: 21, scheduled: 22, cancelled: 1 },
      { label: "Fri", completed: 19, scheduled: 21, cancelled: 2 },
      { label: "Sat", completed: 24, scheduled: 26, cancelled: 2 },
      { label: "Today", completed: 1, scheduled: 5, cancelled: 0 },
    ],
    "14d": [
      { label: "W1 Mon-Tue", completed: 31, scheduled: 35, cancelled: 3 },
      { label: "W1 Wed-Thu", completed: 36, scheduled: 39, cancelled: 2 },
      { label: "W1 Fri-Sat", completed: 42, scheduled: 46, cancelled: 3 },
      { label: "W2 Mon-Tue", completed: 32, scheduled: 36, cancelled: 3 },
      { label: "W2 Wed-Thu", completed: 36, scheduled: 39, cancelled: 2 },
      { label: "W2 Fri-Today", completed: 44, scheduled: 52, cancelled: 2 },
    ],
    "30d": [
      { label: "Week 1", completed: 98, scheduled: 109, cancelled: 8 },
      { label: "Week 2", completed: 106, scheduled: 118, cancelled: 9 },
      { label: "Week 3", completed: 112, scheduled: 121, cancelled: 7 },
      { label: "Week 4", completed: 116, scheduled: 129, cancelled: 8 },
    ],
  },
  clinic_nirmala_pune: {
    "7d": [
      { label: "Mon", completed: 9, scheduled: 10, cancelled: 1 },
      { label: "Tue", completed: 11, scheduled: 12, cancelled: 0 },
      { label: "Wed", completed: 10, scheduled: 12, cancelled: 1 },
      { label: "Thu", completed: 13, scheduled: 14, cancelled: 1 },
      { label: "Fri", completed: 12, scheduled: 13, cancelled: 1 },
      { label: "Sat", completed: 15, scheduled: 16, cancelled: 1 },
      { label: "Today", completed: 0, scheduled: 2, cancelled: 0 },
    ],
    "14d": [
      { label: "W1 Mon-Wed", completed: 28, scheduled: 31, cancelled: 2 },
      { label: "W1 Thu-Sat", completed: 38, scheduled: 41, cancelled: 2 },
      { label: "W2 Mon-Wed", completed: 30, scheduled: 34, cancelled: 2 },
      { label: "W2 Thu-Today", completed: 40, scheduled: 45, cancelled: 3 },
    ],
    "30d": [
      { label: "Week 1", completed: 62, scheduled: 68, cancelled: 4 },
      { label: "Week 2", completed: 66, scheduled: 72, cancelled: 4 },
      { label: "Week 3", completed: 70, scheduled: 76, cancelled: 5 },
      { label: "Week 4", completed: 71, scheduled: 79, cancelled: 5 },
    ],
  },
};

export const DEMO_ACTIVITY: DemoActivityItem[] = [
  {
    id: "act_1",
    clinicId: "clinic_aarogya_blr",
    actorName: "Dr. Meera Patil",
    actorRole: "dermatologist",
    action: "Started consultation for",
    target: "Kavya Nair (PT-2026-000412)",
    timestampLabel: "10:16 AM",
    category: "clinical",
    isDemo: true,
  },
  {
    id: "act_2",
    clinicId: "clinic_aarogya_blr",
    actorName: "Anjali Rao (Front Desk)",
    actorRole: "receptionist",
    action: "Issued walk-in token W-04 for",
    target: "Siddharth Rao",
    timestampLabel: "10:04 AM",
    category: "appointment",
    isDemo: true,
  },
  {
    id: "act_3",
    clinicId: "clinic_aarogya_blr",
    actorName: "Dr. Meera Patil",
    actorRole: "dermatologist",
    action: "Completed consultation for",
    target: "Vikram Hegde (PT-2026-000341)",
    timestampLabel: "09:52 AM",
    category: "clinical",
    isDemo: true,
  },
  {
    id: "act_4",
    clinicId: "clinic_aarogya_blr",
    actorName: "Anjali Rao (Front Desk)",
    actorRole: "receptionist",
    action: "Registered new patient",
    target: "Kavya Nair (PT-2026-000412)",
    timestampLabel: "09:15 AM",
    category: "patient",
    isDemo: true,
  },
  {
    id: "act_5",
    clinicId: "clinic_nirmala_pune",
    actorName: "Dr. Ananya Joshi",
    actorRole: "dermatologist",
    action: "Checked in morning queue for",
    target: "Sneha Kulkarni (PT-2026-000189)",
    timestampLabel: "09:32 AM",
    category: "appointment",
    isDemo: true,
  },
];

export const DEMO_NOTIFICATIONS: DemoNotification[] = [
  {
    id: "not_1",
    clinicId: "clinic_aarogya_blr",
    title: "Overdue follow-up alert",
    body: "Neha Sharma (PT-2026-000374) is due for Microneedling Session 4 scheduling.",
    timeAgo: "18m ago",
    read: false,
    href: "/follow-ups",
    isDemo: true,
  },
  {
    id: "not_2",
    clinicId: "clinic_aarogya_blr",
    title: "Walk-in patient checked in",
    body: "Siddharth Rao assigned token W-04 for Dr. Rohan Deshmukh.",
    timeAgo: "34m ago",
    read: false,
    href: "/appointments",
    isDemo: true,
  },
  {
    id: "not_3",
    clinicId: "clinic_aarogya_blr",
    title: "WhatsApp integration not connected",
    body: "Add WHATSAPP_TOKEN and WHATSAPP_PHONE_ID in Settings to enable live reminders.",
    timeAgo: "2h ago",
    read: true,
    href: "/settings",
    isDemo: true,
  },
  {
    id: "not_4",
    clinicId: "clinic_nirmala_pune",
    title: "Morning schedule ready",
    body: "2 appointments scheduled today for Dr. Ananya Joshi.",
    timeAgo: "1h ago",
    read: false,
    href: "/appointments",
    isDemo: true,
  },
];
