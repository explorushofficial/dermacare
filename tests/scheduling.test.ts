import assert from "node:assert/strict";
import test from "node:test";
import { hasPermission, RbacError } from "../src/lib/rbac";
import {
  buildDeterministicSlotKey,
  computeSlotsForDate,
  detectScheduleConflicts,
} from "../src/lib/scheduling/availability";
import {
  assertCanAccessAppointment,
  requireSchedulingPermission,
} from "../src/lib/scheduling/auth";
import {
  assertValidAppointmentTransition,
  canCancelStatus,
  canRescheduleStatus,
  isSlotLockReleasedStatus,
  SchedulingStateError,
} from "../src/lib/scheduling/state-machine";
import {
  formatDateInTz,
  formatTime24InTz,
  normalizeIndianMobile,
  zonedDateTimeToUtc,
} from "../src/lib/scheduling/timezone";
import type {
  AppointmentRecord,
  AppointmentTypeConfig,
  BookingLock,
  ClinicBranch,
  DoctorAvailability,
  DoctorLeave,
  SchedulingActor,
} from "../src/types/scheduling";

function createTestBranch(): ClinicBranch {
  return {
    id: "branch_1",
    clinicId: "clinic_1",
    name: "Indiranagar Main",
    address: "100 Feet Rd",
    city: "Bengaluru",
    phone: "+91 80 4000 0000",
    timezone: "Asia/Kolkata",
    operatingHours: {
      start: "09:00",
      end: "19:00",
      openDays: [1, 2, 3, 4, 5, 6],
    },
    rooms: ["Consult Room 1"],
    active: true,
  };
}

function createTestAppointmentType(durationMin = 30): AppointmentTypeConfig {
  return {
    id: "type_1",
    clinicId: "clinic_1",
    name: "Dermatology Consultation",
    description: "Standard consultation",
    durationMin,
    bufferAfterMin: 0,
    consultationModes: ["In-clinic"],
    eligibleDoctorIds: ["doc_1"],
    branchIds: ["branch_1"],
    active: true,
    updatedAt: "2026-12-01T00:00:00Z",
  };
}

function createTestAvailability(): DoctorAvailability {
  return {
    id: "doc_1__branch_1",
    clinicId: "clinic_1",
    doctorId: "doc_1",
    branchId: "branch_1",
    slotIntervalMin: 30,
    defaultDurationMin: 30,
    bufferMin: 0,
    advanceBookingDays: 30,
    minBookingNoticeMin: 0,
    maxDailyAppointments: 20,
    updatedAt: "2026-12-01T00:00:00Z",
    updatedById: "admin_1",
    weeklyRules: [0, 1, 2, 3, 4, 5, 6].map((d) => ({
      dayOfWeek: d,
      enabled: d !== 0,
      branchId: "branch_1",
      shifts:
        d === 0
          ? []
          : [
              { start: "09:00", end: "12:00" },
              { start: "16:00", end: "18:00" },
            ],
      breaks:
        d === 0
          ? []
          : [{ label: "Break", start: "12:00", end: "16:00" }],
    })),
  };
}

test("Timezone: converts Asia/Kolkata wall clock to exact UTC and back", () => {
  const utc = zonedDateTimeToUtc("2026-12-21", "09:30", "Asia/Kolkata");
  assert.equal(utc.toISOString(), "2026-12-21T04:00:00.000Z");
  assert.equal(formatDateInTz(utc, "Asia/Kolkata"), "2026-12-21");
  assert.equal(formatTime24InTz(utc, "Asia/Kolkata"), "09:30");
  assert.equal(normalizeIndianMobile("9876543210"), "9876543210");
  assert.equal(normalizeIndianMobile("+91 98765-43210"), "9876543210");
});

test("State Machine: enforces valid transitions and rejects illegal shortcuts", () => {
  assertValidAppointmentTransition("Pending", "Confirmed");
  assertValidAppointmentTransition("Confirmed", "Checked In");
  assertValidAppointmentTransition("Checked In", "In Consultation");
  assertValidAppointmentTransition("In Consultation", "Completed");

  assert.throws(
    () => assertValidAppointmentTransition("Pending", "Completed"),
    SchedulingStateError
  );
  assert.throws(
    () => assertValidAppointmentTransition("Completed", "Confirmed"),
    SchedulingStateError
  );
  assert.throws(
    () => assertValidAppointmentTransition("Cancelled", "Checked In"),
    SchedulingStateError
  );

  assert.equal(isSlotLockReleasedStatus("Cancelled"), true);
  assert.equal(isSlotLockReleasedStatus("No Show"), true);
  assert.equal(isSlotLockReleasedStatus("Confirmed"), false);
  assert.equal(canRescheduleStatus("Confirmed"), true);
  assert.equal(canRescheduleStatus("Completed"), false);
  assert.equal(canCancelStatus("Pending"), true);
  assert.equal(canCancelStatus("In Consultation"), false);
});

test("Availability Engine: enforces overlapping duration blocking, leave, & released locks", () => {
  const branch = createTestBranch();
  const av = createTestAvailability();
  const aptType = createTestAppointmentType(30);
  const dateYmd = "2026-12-22"; // Tuesday
  const nowUtc = new Date("2026-12-20T00:00:00.000Z");

  // 45-minute booking starting 10:00 AM IST -> 04:30 UTC to 05:15 UTC
  // Should block BOTH 10:00 and 10:30 30-min slots!
  const lockStart = zonedDateTimeToUtc(dateYmd, "10:00", "Asia/Kolkata").toISOString();
  const lockEnd = zonedDateTimeToUtc(dateYmd, "10:45", "Asia/Kolkata").toISOString();
  const activeLock: BookingLock = {
    id: buildDeterministicSlotKey({
      clinicId: "clinic_1",
      branchId: "branch_1",
      doctorId: "doc_1",
      startAtUtc: lockStart,
    }),
    clinicId: "clinic_1",
    branchId: "branch_1",
    doctorId: "doc_1",
    appointmentId: "appt_1",
    startAt: lockStart,
    endAt: lockEnd,
    bufferedEndAt: lockEnd,
    status: "active",
    createdAt: "2026-12-20T00:00:00Z",
    updatedAt: "2026-12-20T00:00:00Z",
  };

  const res = computeSlotsForDate({
    clinicId: "clinic_1",
    branch,
    doctorId: "doc_1",
    availability: av,
    appointmentType: aptType,
    leaves: [],
    activeLocksOrAppointments: [activeLock],
    dateYmd,
    nowUtc,
  });

  const slot1000 = res.slots.find((s) => s.timeHm === "10:00");
  const slot1030 = res.slots.find((s) => s.timeHm === "10:30");
  const slot1100 = res.slots.find((s) => s.timeHm === "11:00");
  assert.equal(slot1000?.available, false);
  assert.equal(slot1030?.available, false);
  assert.equal(slot1100?.available, true);

  // Full-day leave blocks whole day
  const fullLeave: DoctorLeave = {
    id: "lv_1",
    clinicId: "clinic_1",
    doctorId: "doc_1",
    branchId: "branch_1",
    type: "full_day",
    startDate: dateYmd,
    endDate: dateYmd,
    reason: "Conference",
    createdAt: "2026-12-20T00:00:00Z",
    createdById: "doc_1",
    active: true,
  };
  const leaveRes = computeSlotsForDate({
    clinicId: "clinic_1",
    branch,
    doctorId: "doc_1",
    availability: av,
    appointmentType: aptType,
    leaves: [fullLeave],
    activeLocksOrAppointments: [],
    dateYmd,
    nowUtc,
  });
  assert.equal(leaveRes.dayStatus, "doctor_leave");
  assert.equal(leaveRes.slots.length, 0);

  // Conflict detector warns when leave hits existing confirmed appointment
  const appt: AppointmentRecord = {
    id: "appt_1",
    clinicId: "clinic_1",
    branchId: "branch_1",
    branchName: "Indiranagar Main",
    clinicTimezone: "Asia/Kolkata",
    bookingReference: "DC-1001",
    patientId: "pat_1",
    patientCode: "PAT-001",
    patientName: "Aarav",
    patientMobile: "+919876543210",
    doctorId: "doc_1",
    doctorName: "Dr. Meera",
    appointmentTypeId: "type_1",
    appointmentTypeName: "First Consult",
    consultationMode: "In-clinic",
    startAt: lockStart,
    endAt: lockEnd,
    localDate: dateYmd,
    localTimeLabel: "10:00 AM",
    durationMin: 45,
    bufferAfterMin: 0,
    status: "Confirmed",
    isWalkIn: false,
    lockId: activeLock.id,
    rescheduleCount: 0,
    createdAt: "2026-12-20T00:00:00Z",
    createdById: "pat_1",
    createdByRole: "patient",
    updatedAt: "2026-12-20T00:00:00Z",
  };
  const conflicts = detectScheduleConflicts({
    appointments: [appt],
    availability: av,
    leaves: [fullLeave],
    timezone: "Asia/Kolkata",
  });
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].appointmentId, "appt_1");
});

test("RBAC & Security: isolates patients, receptionists, doctors, and cross-clinic actors", () => {
  assert.equal(hasPermission({ role: "patient" }, "appointment:book"), true);
  assert.equal(hasPermission({ role: "patient" }, "appointment:view_all"), false);
  assert.equal(hasPermission({ role: "patient" }, "appointment:checkin"), false);
  assert.equal(hasPermission({ role: "receptionist" }, "appointment:checkin"), true);
  assert.equal(hasPermission({ role: "receptionist" }, "clinical:read"), false);
  assert.equal(hasPermission({ role: "dermatologist" }, "clinical:read"), true);
  assert.equal(hasPermission({ role: "dermatologist" }, "appointment:complete"), true);
  assert.equal(hasPermission({ role: "dermatologist" }, "availability:manage"), true);
  assert.equal(hasPermission({ role: "clinic_admin" }, "scheduling:settings_manage"), true);

  const appt = {
    clinicId: "clinic_A",
    patientId: "patient_1",
    doctorId: "doc_1",
  };

  const otherPatient: SchedulingActor = {
    uid: "u_p2",
    role: "patient",
    clinicId: "clinic_A",
    displayName: "Patient Two",
    email: "p2@example.com",
    patientId: "patient_2",
  };
  assert.throws(() => assertCanAccessAppointment(otherPatient, appt), RbacError);

  const crossClinicAdmin: SchedulingActor = {
    uid: "u_admin_b",
    role: "clinic_admin",
    clinicId: "clinic_B",
    displayName: "Other Clinic",
    email: "adminb@example.com",
  };
  assert.throws(() => assertCanAccessAppointment(crossClinicAdmin, appt), RbacError);

  const ownPatient: SchedulingActor = {
    uid: "u_p1",
    role: "patient",
    clinicId: "clinic_A",
    displayName: "Patient One",
    email: "p1@example.com",
    patientId: "patient_1",
  };
  assert.doesNotThrow(() => assertCanAccessAppointment(ownPatient, appt));
  assert.doesNotThrow(() =>
    requireSchedulingPermission(ownPatient, "appointment:book")
  );
  assert.throws(
    () => requireSchedulingPermission(ownPatient, "appointment:create"),
    RbacError
  );
});
