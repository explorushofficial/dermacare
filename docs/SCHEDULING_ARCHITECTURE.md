# Dermacare — Two-Sided Scheduling & Appointment Firestore Architecture

## Canonical Firestore Subcollection Layout

All scheduling data is tenant-scoped under `clinics/{clinicId}`:

- `clinics/{clinicId}/branches/{branchId}` — Clinic branches, IANA timezone (`Asia/Kolkata`), operating hours (`start`, `end`, `openDays`), rooms, active status.
- `clinics/{clinicId}/doctors/{doctorId}` — Doctor profiles, linked branches, supported consultation modes, verification badge metadata (`verificationStatus` + `registrationNo`).
- `clinics/{clinicId}/doctors/{doctorId}/availability/{availabilityId}` — Weekly shift rules (`shifts`, `breaks`), `slotIntervalMin`, `defaultDurationMin`, `bufferMin`, `advanceBookingDays`, `minBookingNoticeMin`, `maxDailyAppointments`.
- `clinics/{clinicId}/doctors/{doctorId}/leave/{leaveId}` — Full-day, partial-day, vacation, emergency leave, and blocked intervals (`active` flag, never silently erasing confirmed visits).
- `clinics/{clinicId}/appointmentTypes/{typeId}` — Configurable visit types (`durationMin`, `bufferAfterMin`, `consultationModes`, `pricePaise`, `preparationInstructions`, `eligibleDoctorIds`, `branchIds`).
- `clinics/{clinicId}/patients/{patientId}` — Shared patient directory (deduplicated on `normalizedMobile`, separated into operational demographics vs RBAC-gated clinical summary).
- `clinics/{clinicId}/appointments/{appointmentId}` — Authoritative UTC timestamps (`startAt`, `endAt`), `localDate` + `localTimeLabel` in clinic IANA TZ, lifecycle `status`, `lockId`, `idempotencyKey`, `tokenNo`, `isWalkIn`, `rescheduleCount`.
- `clinics/{clinicId}/bookingLocks/{lockId}` — Atomic transaction locks keyed deterministically on `clinicId__branchId__doctorId__startAtUtc`, storing `[startAt, bufferedEndAt]` intervals to reject overlapping bookings concurrently (`409 SLOT_UNAVAILABLE`). Released atomically on cancellation, no-show, or reschedule.
- `clinics/{clinicId}/appointmentHistory/{historyId}` — Immutable status transition & reschedule timeline (`previousStatus`, `newStatus`, `actorId`, `actorRole`, `reason`, `at`).
- `clinics/{clinicId}/queueEntries/{entryId}` — Daily live waiting queue tokens ordered by `checkedInAt` and priority (`Normal`, `Urgent`, `Walk-In`) without clinical diagnoses.
- `clinics/{clinicId}/reminderJobs/{jobId}` — Idempotent consent-verified reminder jobs (`24h_before`, `2h_before`) accurately recording `queued_pending_provider` / `blocked_no_consent` / `cancelled` (never faking sent statuses).
- `clinics/{clinicId}/waitlist/{waitlistId}` — Automatically surfaced (`status: "notified_slot_open"`) when an eligible appointment cancels.
- `clinics/{clinicId}/schedulingSettings/config` — Cancellation window, reschedule window, advance limit, minimum notice, walk-in override toggle, token prefix, reminder offsets.
- `auditLogs/{logId}` — Top-level immutable audit log persisted across all clinical, scheduling, availability, and configuration mutations.

## Composite Indexes (`firestore.indexes.json`)

- `appointments`: `(clinicId ASC, startAt DESC)`, `(doctorId ASC, localDate ASC, startAtUtc ASC)`, `(patientId ASC, startAtUtc DESC)`
- `bookingLocks`: `(doctorId ASC, released ASC, startAtUtc ASC)`
- `queueEntries`: `(localDate ASC, priorityRank ASC)`
- `appointmentHistory`: `(appointmentId ASC, changedAt ASC)`
- Runtime queries in `src/lib/repositories/scheduling.ts` also use single-field equality filters where appropriate so interactive queries stay resilient without failing on cold index builds.
