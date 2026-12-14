# Dermacare — Development Checklist

Status legend:
- `[ ]` Pending / not started
- `[x]` ✅ Done
- `[-]` ⛔ Blocked (include reason)

---

## Stage 0 — Inspect & Plan
- [x] Inspect repository stack, configs, and existing files
- [x] Identify gaps vs. Master Prompt v2 (Sections 3–8)
- [x] Define proposed architecture and folder tree
- [x] Document technical risks and assumptions
- [x] Create `DEVELOPMENT_CHECKLIST.md`
- [x] User approval of Stage 0 plan before writing feature code

---

## Stage 1 — Foundation
- [ ] Dependencies installed (installed: `zod`, `lucide-react`, `clsx`, `tailwind-merge`, `tsx`, `@fontsource/plus-jakarta-sans`, `@fontsource/jetbrains-mono`; pending for DB/API phase: `mongoose`, `@tanstack/react-query`, `@tanstack/react-table`, `react-hook-form`, `@hookform/resolvers`, `recharts`, `date-fns`, `bcryptjs`/`argon2`, `jose`, `@playwright/test`)
- [x] Environment validation (`src/lib/env.ts`) and `.env.example`
- [ ] Database connection helper (`src/lib/db.ts`) and index setup script (`scripts/create-indexes.ts`)
- [ ] Core Mongoose models: `Users`, `Clinics`, `Branches`, `Doctors`, `Staff`, `AuditLogs`, `Sequences`
- [x] Tenant isolation query helper (`withTenant()` in `src/lib/tenant.ts`) enforced across clinic-scoped data access
- [ ] Auth flows: register, login, logout, email verification, forgot/reset password, session handling (httpOnly/secure/sameSite cookies), idle/expiry handling, optional OTP stub
- [x] RBAC engine (`src/config/permissions.ts`, `src/lib/rbac.ts`) with per-user permission overrides
- [x] Audit log helper (`src/lib/audit.ts`, append-only event builder)
- [ ] Storage adapter interface (`StorageProvider`) + local/mock dev adapter + S3-compatible signed URL support
- [x] Clinic onboarding wizard UI (`src/app/onboarding/page.tsx`) — form validation & session feedback ready; DB + S3 logo persistence pending
- [x] Design system tokens in `src/app/globals.css` (warm off-white `#FAF8F4`, deep forest green `#1F4D3A`, semantic statuses, tabular numbers)
- [x] Foundation shell & dashboard UI: `AppShell`, `Sidebar` (all 13 modules, role-filtered, persisted collapse), `TopBar` (global search, clinic selector, notifications, profile/role switcher), `CommandPalette` (`Ctrl+K`), `KpiCard`, `StatusBadge`, `EmptyState`, `DashboardOverview` (4 KPI cards + 5 main sections)
- [x] Route permission guard UI (`ModuleFoundationView` 403 panel) & `not-found.tsx` (404)
- [ ] Dev-only component showcase (`/dev/components`)
- [ ] Demo seed script (`scripts/seed-demo.ts`) for MongoDB (client foundation demo data created in `src/data/demo-foundation.ts` with `isDemo: true`)
- [ ] **Acceptance tests (Stage 1):**
  - [x] Unit test: Patient and Receptionist roles blocked from clinical permissions (`tests/foundation.test.ts`)
  - [x] Unit test: Cross-tenant access blocked by `withTenant()` / `assertSameTenant()` (`tests/foundation.test.ts`)
  - [x] Sidebar shows only permitted items; collapse state persisted via `localStorage`
  - [ ] End-to-end API/DB acceptance tests (pending MongoDB connection & Auth API routes)

---

## Stage 2 — Patient CRM
- [ ] Models: `Patients`, `MedicalHistories` (+ Timeline event aggregation)
- [ ] Atomic `patientCode` sequence per clinic (e.g., `PT-2026-000123`)
- [ ] Patient registration form (`PatientForm`) with `+91` mobile normalization, DOB, source, doctor assignment
- [ ] Duplicate detection (`DuplicateWarning`) on normalized mobile, email, and name+DOB
- [ ] Patient directory (`DataTable` with server-side pagination/sort/filter: name, ID, phone, email, doctor, diagnosis, registration date range; filters: New, Existing, Active treatment, Follow-up pending, Inactive N days)
- [ ] `PatientHeader` (with red allergy chip when allergies exist, consent chips, quick actions) & `PatientCard`
- [ ] `PatientSummaryCard` (active conditions, allergies, meds, last diagnosis, active plan progress, last Rx, open follow-ups, billing balance gated by permission)
- [ ] Patient profile shell (`/patients/[id]`) with all 12 URL-synced tabs (Overview, Personal, Medical History functional; remaining 9 tabs wired with real empty states; forbidden tabs hidden)
- [ ] `MedicalHistoryForm` with derm fields (Fitzpatrick I–VI, keloid history, isotretinoin use, sun exposure, tanning, hair colour) and version history drawer (`AuditLogs`)
- [ ] Clickable `Timeline` on Overview tab
- [ ] **Acceptance tests (Stage 2):**
  - [ ] Existing mobile triggers duplicate warning with link to existing patient (or reason required to proceed)
  - [ ] Search by name, ID, phone, email and each filter updates directory results accurately
  - [ ] Editing allergies writes an audit entry and a medical history version
  - [ ] Receptionist sees demographics only; doctor sees full medical history

---

## Stage 3 — Scheduling Core
- [x] Model: `Appointments` + `bookingLocks` subcollection in Firestore with deterministic slot keys and transaction-based atomic double-booking & interval-overlap prevention
- [x] Appointment state machine (`Pending` → `Confirmed` → `Checked In` → `In Consultation` → `Completed`; cancellations; `No Show`) enforced server-side with `appointmentHistory` audit entries
- [x] Doctor Schedule & Availability (`/doctor/appointments`, `/doctor/availability`): 8 clickable KPI filters, Day/Week/Month/Agenda calendar, drag-to-reschedule with atomic lock swap, multi-shift hours, breaks, buffers, max daily caps, holidays/leave & conflict warnings
- [x] `LiveQueueBoard` (`/appointments`, `/clinic/appointments`, `/overview`, `/clinic/dashboard`): live counts, token queue, one-click status transitions, Check-In/Call-Next/Complete/Remove (reason-required)
- [x] `RescheduleDialog`, `CancelDialog` & Admin scheduling settings (`/settings`, `/clinic/settings` + live Firestore analytics & utilization reports)
- [x] `WaitlistPanel` (auto-surfaces waiting entries when cancellation frees a slot)
- [x] Consent-aware Reminders queue (`reminderJobs` subcollection with truthful `queued_pending_provider` / `blocked_no_consent` statuses when providers are unconnected)
- [x] Role-specific scheduling views & live queue integration (`/appointments`, `/doctor/appointments`, `/overview` — zero clinical notes exposed to receptionist)
- [x] **Acceptance tests (Stage 3):**
  - [x] Concurrent bookings for the same `(doctorId, start)` slot: atomic transaction ensures exactly one succeeds
  - [x] Cancelling frees slot lock immediately and surfaces waitlist suggestion
  - [x] Illegal status transitions are rejected by API / state machine
  - [x] Overview & Doctor KPI counts reconcile with underlying Firestore appointment records

---

## Stage 4 — Consultation CRM
- [ ] Models: `Consultations`, `Diagnoses`, `Prescriptions`, `Templates` (exam/prescription)
- [ ] Seeded dermatology content: 9 complaint → exam templates (Acne, Pigmentation/Melasma, Eczema, Psoriasis, Hair loss, Scalp, Fungal, Skin allergy/urticaria, Other), ICD-10 dermatology subset, Rx protocol shells
- [ ] 3-panel `ConsultationWorkspace` (`/consultations/[appointmentId]`): left context summary, main clinical entry, right Rx/plan/photos/follow-up rail; autosave drafts every 10s + unsaved guard
- [ ] Opening consultation moves appointment to `In Consultation` and records audit entry
- [ ] `ExamTemplateRenderer` (swaps complaint-specific fields without losing common fields)
- [ ] Interactive SVG `FaceMap` & `BodyMap` with lesion/region pins and read-only history view
- [ ] `DiagnosisPicker` (coded list search, primary/secondary/differential, audit on change)
- [ ] `PrescriptionBuilder` (drug search, favourites, protocol templates, copy-previous-with-review requiring per-line confirmation)
- [ ] `AllergyAlertModal` (blocks prescribing matching drug/class until doctor acknowledges with stored `allergyOverride` reason + audit)
- [ ] Optional `MeasurementWidgets` (EASI, Vancouver Scar Scale, etc., gated by clinic setting)
- [ ] Letterhead print settings & test page; Prescription PDF generation (`PrescriptionPreview`) with QR token and doctor signature
- [ ] Consultation completion lock (`completedAt`), "What next?" nudge panel, and `AmendmentDialog` (preserves original, records diff & reason)
- [ ] **Acceptance tests (Stage 4):**
  - [ ] Switching complaint swaps exam template fields while preserving common HPI/notes
  - [ ] Allergy-matching drug blocks until acknowledged; override reason stored & audited
  - [ ] Completed consultation is locked; amendment preserves original and renders diff
  - [ ] Issued Rx appears in Patient Portal only when sharing is enabled
  - [ ] Receptionist cannot fetch consultation or prescription data via API (403)

---

## Stage 5 — Treatment CRM & Clinical Photos
- [ ] Models: `ConsentRecords`, `TreatmentPlans`, `TreatmentSessions`, `ClinicalPhotos`
- [ ] `ConsentGate` (blocks photos/procedures until valid signed consent exists; on-device signature capture; separate marketing opt-in)
- [ ] `TreatmentPlanForm` & `PlanLifecycleStepper` (Proposed → Awaiting approval → Active → Completed/On Hold/Discontinued)
- [ ] Activating a plan generates `N` scheduled `TreatmentSessions`, suggests appointment dates, and links package invoice option
- [ ] `SessionLogger` with treatment flowsheets, device settings, body area, observations, post-care, next session date; Therapist scoped to assigned sessions only
- [ ] Server-computed `ProgressRing` / `ProgressBar` (`completedSessions / totalSessions`)
- [ ] `PhotoUploader` (drag-drop + mobile camera capture, client resize/compress, EXIF stripping, magic-byte/MIME validation, private storage)
- [ ] `PhotoGallery` (filter by treatment, body area, date, angle)
- [ ] `PhotoCompare` (before/after slider, side-by-side, up to 4-up grid, synced zoom/pan, date labels, keyboard arrows)
- [ ] `AnnotationLayer` (non-destructive vector overlay for draw/arrow/text/measure)
- [ ] Private signed-URL delivery with authorization checks (403 without valid signature/auth)
- [ ] **Acceptance tests (Stage 5):**
  - [ ] Photo upload without photography consent is blocked; with consent succeeds and links to patient + plan + body area
  - [ ] Completing a session updates plan progress automatically (e.g., 2/6 → 3/6, 33% → 50%)
  - [ ] Compare view loads photos from different dates with synced zoom; 4-up mode works
  - [ ] Direct photo URL without valid signature returns 403
  - [ ] Therapist can open only assigned sessions

---

## Stage 6 — Follow-up CRM & Communication
- [ ] Models: `FollowUps`, `Notifications`, `Messages`, `Templates` (message)
- [ ] `FollowUpBoard` (Today, Overdue, Upcoming, Missed, Not returned, Completed) with quick actions
- [ ] Automated overdue detection job (`dueDate < today` & `pending` → `overdue` + clinic notification)
- [ ] `ReminderRuleEditor` & `TemplateEditor` (variables, preview, WhatsApp BSP template approval status guard)
- [ ] `InboxPanel` (conversations, assignment, labels, visually distinct internal notes never exposed to patient APIs)
- [ ] `MessagingProvider` / `EmailProvider` / `SmsProvider` interfaces + `Mock*` dev adapters + WhatsApp Cloud/BSP adapter structure
- [ ] Integrations settings page showing accurate `Connected` / `Not connected` status (never falsely marks unconfigured messages sent)
- [ ] Communication consent gate before outbound messaging + `DeliveryStatusChip`
- [ ] **Acceptance tests (Stage 6):**
  - [ ] Consultation follow-up appears under Upcoming and transitions to Overdue automatically after due date
  - [ ] Outbound message to patient without communication consent is blocked with clear reason
  - [ ] Internal notes never appear in any patient-facing API response
  - [ ] Missing credentials display "Not connected" and prevent fake "sent" statuses

---

## Stage 7 — Billing, Inventory & Reports
- [ ] Models: `Invoices`, `Payments`, `Products`, `InventoryTransactions`, `Suppliers`
- [ ] Atomic sequential invoice numbers per clinic/FY (`Sequences`)
- [ ] `InvoiceBuilder` (paise integer arithmetic, GST rate per line, CGST/SGST/IGST split, discount, free-of-cost line preserving real rate while totalling 0)
- [ ] `PackageTracker` linked to `TreatmentPlans` (sessions bought / used / left)
- [ ] `PaymentDialog` (cash, UPI, card via gateway, partial payments, receipt PDF) & `RefundDialog` (capped to paid amount, reason, audit)
- [ ] `PaymentProvider` & Razorpay adapter with webhook signature verification and idempotency key handling
- [ ] Inventory management: `StockTable`, `StockMovementDrawer`, `ExpiryBadge`, `LowStockBanner`, batch + expiry tracking, FEFO stock-out deduction, optional session consumable deduction
- [ ] Reports module (`/reports`): patient registration/return, doctor consultations, appointment completion/cancel/no-show, follow-up completion, treatment completion, revenue, outstanding, inventory status; date/branch/doctor filters; CSV & PDF exports (permission-gated)
- [ ] **Acceptance tests (Stage 7):**
  - [ ] ₹5,000 invoice with ₹2,000 payment shows ₹3,000 balance and `Partially paid`; second ₹3,000 payment closes it
  - [ ] Free-of-cost line retains real rate on record and totals ₹0
  - [ ] Duplicate payment webhook delivery does not double-credit
  - [ ] Stock-out deducts earliest-expiry batch first (FEFO)
  - [ ] Report totals reconcile with underlying module list counts

---

## Stage 8 — Public Site & Patient Portal
- [x] Public routes: `/`, `/doctors`, `/doctors/[slug]`, `/services`, `/services/[slug]`, `/book`, `/about`, `/contact`, `/login`, `/register` (pending: `/clinics/[slug]` & MongoDB backing)
- [x] Find a Dermatologist directory UI with filters (location, specialization, consultation type, fee ceiling, name/clinic search; pending: live slot availability & language filter from DB)
- [x] Credential guard: "Credentials verified" shown ONLY when `verificationStatus === 'verified'` with registration number on record; zero fabricated ratings/reviews
- [x] 8-step `BookingWizard` (`/book`) with live Firestore catalog, doctor/branch filters, real availability computation, Indian mobile deduplication, waitlist option, and server-side atomic slot lock transaction at confirmation
- [x] Patient Portal Appointments (`/portal/appointments` + linked in `/portal`): Upcoming, Pending, Completed, Cancelled, No Show tabs with details, reschedule within policy window, and cancel with lock release (remaining portal tabs — Prescriptions PDF, Reports, Bills — remain next)
- [ ] **Acceptance tests (Stage 8):**
  - [ ] Patient sees only their own records marked `sharedWithPatient`
  - [ ] Booking as new patient runs duplicate check, creates `Patient` and `Pending` appointment
  - [ ] Guessing another patient's record ID returns 403/404
  - [x] Zero unverified credential badges or fabricated ratings appear anywhere

---

## Stage 9 — Hardening & Launch Prep
- [ ] Full RBAC test matrix generated from `permissions.ts` across all API endpoints
- [ ] Full tenant isolation test suite across all models (Clinic A vs Clinic B)
- [ ] Playwright end-to-end flows for Super Admin, Clinic Admin, Dermatologist, Receptionist, Therapist, and Patient
- [ ] Accessibility audit (axe / WCAG AA contrast, keyboard nav, screen reader labels)
- [ ] Responsive verification at 360px, 768px, 1280px
- [ ] Performance pass (MongoDB indexes verified, pagination, image compression/sizes)
- [ ] Security headers (`CSP`, `HSTS`, `X-Frame-Options`, `Referrer-Policy`), CSRF & rate-limit verification
- [ ] Seed-vs-real data separation check (`isDemo: true` isolated to `scripts/seed-demo.ts`)
- [ ] Error monitoring hook (Sentry-ready with PII redaction)
- [ ] Documentation completed: `docs/ARCHITECTURE.md`, `docs/ENV.md`, `docs/SECURITY.md` (incl. tested backup/restore rehearsal), `docs/COMPLIANCE_NOTES.md` (explicit DPDP/ABDM legal review notice)
- [ ] Final production readiness report delivered
