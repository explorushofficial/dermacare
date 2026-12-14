import type {
  AppointmentRecord,
  AppointmentTypeConfig,
  BookingLock,
  ClinicBranch,
  DoctorAvailability,
  DoctorLeave,
} from "@/types/scheduling";
import {
  DEFAULT_CLINIC_TIMEZONE,
  formatDateInTz,
  getDayOfWeekFromYmd,
  minutesToTime12Label,
  minutesToTimeHm,
  timeHmToMinutes,
  zonedDateTimeToUtc,
} from "./timezone";

export interface ComputedTimeSlot {
  startAtUtc: string;
  endAtUtc: string;
  bufferedEndAtUtc: string;
  timeHm: string;
  label: string;
  period: "Morning" | "Afternoon" | "Evening";
  available: boolean;
  unavailableReason?:
    | "booked"
    | "break"
    | "leave"
    | "blocked"
    | "past_notice"
    | "beyond_advance_window"
    | "max_daily_reached"
    | "room_busy"
    | "outside_branch_hours";
  slotKey: string;
}

export interface DayAvailabilitySummary {
  dateYmd: string;
  status:
    | "available"
    | "fully_booked"
    | "doctor_leave"
    | "branch_closed"
    | "past"
    | "beyond_advance";
  availableCount: number;
}

export function buildDeterministicSlotKey(params: {
  clinicId: string;
  branchId: string;
  doctorId: string;
  startAtUtc: string;
}): string {
  const safeStart = params.startAtUtc.replace(/[:.]/g, "-");
  return `${params.clinicId}__${params.branchId}__${params.doctorId}__${safeStart}`;
}

export function intervalsOverlap(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean {
  return aStartMs < bEndMs && aEndMs > bStartMs;
}

export function getPeriodForHour(hour24: number): "Morning" | "Afternoon" | "Evening" {
  if (hour24 < 12) return "Morning";
  if (hour24 < 16) return "Afternoon";
  return "Evening";
}

/**
 * Computes candidate slots and real availability on `dateYmd` for a doctor, branch,
 * and appointment type from actual rules, leaves, active locks/appointments, and server time.
 */
export function computeSlotsForDate(params: {
  clinicId: string;
  branch: ClinicBranch;
  doctorId: string;
  availability: DoctorAvailability;
  appointmentType: AppointmentTypeConfig;
  leaves: DoctorLeave[];
  activeLocksOrAppointments: Array<{
    startAt: string;
    endAt: string;
    bufferedEndAt?: string;
    roomId?: string;
    status?: string;
  }>;
  dateYmd: string;
  nowUtc?: Date;
  roomId?: string;
}): {
  dateYmd: string;
  dayStatus: DayAvailabilitySummary["status"];
  slots: ComputedTimeSlot[];
} {
  const tz = params.branch.timezone || DEFAULT_CLINIC_TIMEZONE;
  const now = params.nowUtc ?? new Date();
  const todayInTz = formatDateInTz(now, tz);

  if (!params.branch.active) {
    return { dateYmd: params.dateYmd, dayStatus: "branch_closed", slots: [] };
  }
  if (params.dateYmd < todayInTz) {
    return { dateYmd: params.dateYmd, dayStatus: "past", slots: [] };
  }

  // Advance window check
  const maxDateMs =
    zonedDateTimeToUtc(todayInTz, "00:00", tz).getTime() +
    params.availability.advanceBookingDays * 86_400_000;
  const targetDayStartMs = zonedDateTimeToUtc(params.dateYmd, "00:00", tz).getTime();
  if (targetDayStartMs > maxDateMs) {
    return { dateYmd: params.dateYmd, dayStatus: "beyond_advance", slots: [] };
  }

  const dow = getDayOfWeekFromYmd(params.dateYmd);
  if (!params.branch.operatingHours.openDays.includes(dow)) {
    return { dateYmd: params.dateYmd, dayStatus: "branch_closed", slots: [] };
  }

  const dayRule = params.availability.weeklyRules.find((r) => r.dayOfWeek === dow);
  if (!dayRule || !dayRule.enabled || dayRule.shifts.length === 0) {
    return { dateYmd: params.dateYmd, dayStatus: "branch_closed", slots: [] };
  }

  // Full-day or vacation leave covering dateYmd
  const activeLeaves = params.leaves.filter(
    (l) =>
      l.active &&
      (!l.branchId || l.branchId === params.branch.id) &&
      params.dateYmd >= l.startDate &&
      params.dateYmd <= l.endDate
  );
  const hasFullDayLeave = activeLeaves.some(
    (l) => l.type === "full_day" || l.type === "vacation" || l.type === "emergency"
  );
  if (hasFullDayLeave) {
    return { dateYmd: params.dateYmd, dayStatus: "doctor_leave", slots: [] };
  }

  const durationMin = params.appointmentType.durationMin || params.availability.defaultDurationMin;
  const bufferMin =
    params.appointmentType.bufferAfterMin ?? params.availability.bufferMin ?? 0;
  const stepMin = Math.max(5, params.availability.slotIntervalMin || 15);
  const minNoticeCutoffMs =
    now.getTime() + (params.availability.minBookingNoticeMin ?? 0) * 60_000;

  const branchOpenMin = timeHmToMinutes(params.branch.operatingHours.start);
  const branchCloseMin = timeHmToMinutes(params.branch.operatingHours.end);

  // Filter existing active appointments on this date for daily cap check
  const activeBookings = params.activeLocksOrAppointments.filter(
    (b) => b.status !== "Cancelled" && b.status !== "No Show" && b.status !== "released"
  );
  const dayStartUtcMs = zonedDateTimeToUtc(params.dateYmd, "00:00", tz).getTime();
  const dayEndUtcMs = dayStartUtcMs + 86_400_000;
  const bookingsCountOnDate = activeBookings.filter((b) => {
    const t = new Date(b.startAt).getTime();
    return t >= dayStartUtcMs && t < dayEndUtcMs;
  }).length;
  const capReached =
    params.availability.maxDailyAppointments > 0 &&
    bookingsCountOnDate >= params.availability.maxDailyAppointments;

  const slots: ComputedTimeSlot[] = [];

  for (const shift of dayRule.shifts) {
    const shiftStartMin = Math.max(branchOpenMin, timeHmToMinutes(shift.start));
    const shiftEndMin = Math.min(branchCloseMin, timeHmToMinutes(shift.end));

    for (let cursor = shiftStartMin; cursor + durationMin <= shiftEndMin; cursor += stepMin) {
      const slotHm = minutesToTimeHm(cursor);
      const startUtc = zonedDateTimeToUtc(params.dateYmd, slotHm, tz);
      const startMs = startUtc.getTime();
      const endMs = startMs + durationMin * 60_000;
      const bufferedEndMs = endMs + bufferMin * 60_000;

      let unavailableReason: ComputedTimeSlot["unavailableReason"];

      if (capReached) {
        unavailableReason = "max_daily_reached";
      } else if (startMs < minNoticeCutoffMs) {
        unavailableReason = "past_notice";
      } else {
        // Check breaks
        const inBreak = dayRule.breaks.some((br) => {
          const bStart = timeHmToMinutes(br.start);
          const bEnd = timeHmToMinutes(br.end);
          return intervalsOverlap(cursor, cursor + durationMin, bStart, bEnd);
        });
        if (inBreak) {
          unavailableReason = "break";
        }
      }

      // Check partial-day leave / blocked slots
      if (!unavailableReason) {
        const hitLeave = activeLeaves.some((l) => {
          if (!l.startTime || !l.endTime) return false;
          const lStart = timeHmToMinutes(l.startTime);
          const lEnd = timeHmToMinutes(l.endTime);
          return intervalsOverlap(cursor, cursor + durationMin, lStart, lEnd);
        });
        if (hitLeave) {
          unavailableReason = "blocked";
        }
      }

      // Check existing bookings / active locks for duration + buffer overlap
      if (!unavailableReason) {
        const conflict = activeBookings.some((b) => {
          const bStart = new Date(b.startAt).getTime();
          const bEnd = new Date(b.bufferedEndAt || b.endAt).getTime();
          return intervalsOverlap(startMs, bufferedEndMs, bStart, bEnd);
        });
        if (conflict) {
          unavailableReason = "booked";
        }
      }

      // Room collision check if a specific room is requested
      if (!unavailableReason && params.roomId) {
        const roomBusy = activeBookings.some((b) => {
          if (b.roomId !== params.roomId) return false;
          const bStart = new Date(b.startAt).getTime();
          const bEnd = new Date(b.endAt).getTime();
          return intervalsOverlap(startMs, endMs, bStart, bEnd);
        });
        if (roomBusy) {
          unavailableReason = "room_busy";
        }
      }

      const endUtcIso = new Date(endMs).toISOString();
      const startUtcIso = startUtc.toISOString();
      const hour24 = Math.floor(cursor / 60);

      slots.push({
        startAtUtc: startUtcIso,
        endAtUtc: endUtcIso,
        bufferedEndAtUtc: new Date(bufferedEndMs).toISOString(),
        timeHm: slotHm,
        label: minutesToTime12Label(cursor),
        period: getPeriodForHour(hour24),
        available: !unavailableReason,
        unavailableReason,
        slotKey: buildDeterministicSlotKey({
          clinicId: params.clinicId,
          branchId: params.branch.id,
          doctorId: params.doctorId,
          startAtUtc: startUtcIso,
        }),
      });
    }
  }

  const availableCount = slots.filter((s) => s.available).length;
  const dayStatus: DayAvailabilitySummary["status"] =
    availableCount > 0 ? "available" : "fully_booked";

  return { dateYmd: params.dateYmd, dayStatus, slots };
}

/**
 * Checks whether proposed availability changes or new leave conflict with confirmed upcoming appointments.
 */
export function detectScheduleConflicts(params: {
  appointments: AppointmentRecord[];
  leaves: DoctorLeave[];
  availability?: DoctorAvailability;
  timezone?: string;
}): Array<{
  appointmentId: string;
  bookingReference: string;
  patientName: string;
  localDate: string;
  localTimeLabel: string;
  reason: string;
}> {
  const conflicts: Array<{
    appointmentId: string;
    bookingReference: string;
    patientName: string;
    localDate: string;
    localTimeLabel: string;
    reason: string;
  }> = [];

  for (const apt of params.appointments) {
    if (
      apt.status === "Completed" ||
      apt.status === "Cancelled" ||
      apt.status === "No Show"
    ) {
      continue;
    }

    for (const leave of params.leaves) {
      if (!leave.active) continue;
      if (leave.branchId && leave.branchId !== apt.branchId) continue;
      if (apt.localDate < leave.startDate || apt.localDate > leave.endDate) {
        continue;
      }
      if (
        leave.type === "full_day" ||
        leave.type === "vacation" ||
        leave.type === "emergency"
      ) {
        conflicts.push({
          appointmentId: apt.id,
          bookingReference: apt.bookingReference,
          patientName: apt.patientName,
          localDate: apt.localDate,
          localTimeLabel: apt.localTimeLabel,
          reason: `Overlaps ${leave.type.replace("_", " ")} (${leave.reason})`,
        });
        break;
      }
      if (leave.startTime && leave.endTime) {
        const tz = params.timezone || apt.clinicTimezone || DEFAULT_CLINIC_TIMEZONE;
        const lStart = zonedDateTimeToUtc(apt.localDate, leave.startTime, tz).getTime();
        const lEnd = zonedDateTimeToUtc(apt.localDate, leave.endTime, tz).getTime();
        const aStart = new Date(apt.startAt).getTime();
        const aEnd = new Date(apt.endAt).getTime();
        if (intervalsOverlap(aStart, aEnd, lStart, lEnd)) {
          conflicts.push({
            appointmentId: apt.id,
            bookingReference: apt.bookingReference,
            patientName: apt.patientName,
            localDate: apt.localDate,
            localTimeLabel: apt.localTimeLabel,
            reason: `Overlaps blocked hours ${leave.startTime}–${leave.endTime} (${leave.reason})`,
          });
          break;
        }
      }
    }

    if (params.availability) {
      const dow = getDayOfWeekFromYmd(apt.localDate);
      const dayRule = params.availability.weeklyRules.find((r) => r.dayOfWeek === dow);
      if (!dayRule || !dayRule.enabled) {
        conflicts.push({
          appointmentId: apt.id,
          bookingReference: apt.bookingReference,
          patientName: apt.patientName,
          localDate: apt.localDate,
          localTimeLabel: apt.localTimeLabel,
          reason: "Doctor availability disabled on this day of week",
        });
      }
    }
  }

  return conflicts;
}

export function isLockBlockingInterval(
  lock: BookingLock,
  startMs: number,
  bufferedEndMs: number,
  nowMs: number,
  ignoreAppointmentId?: string
): boolean {
  if (lock.status === "released") return false;
  if (ignoreAppointmentId && lock.appointmentId === ignoreAppointmentId) return false;
  if (lock.status === "hold" && lock.expiresAt && new Date(lock.expiresAt).getTime() <= nowMs) {
    return false;
  }
  const lStart = new Date(lock.startAt).getTime();
  const lEnd = new Date(lock.bufferedEndAt || lock.endAt).getTime();
  return intervalsOverlap(startMs, bufferedEndMs, lStart, lEnd);
}
