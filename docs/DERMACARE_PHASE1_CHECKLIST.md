# Dermacare — Firebase & Skin Passport Checklist

Status legend: `✅` Done · `⏳` Pending · `⛔` Blocked

## Git & Firebase Backend Integration (`feat/sahil` -> `feat/newneeraja`)
- ✅ Preserved active branch `feat/newneeraja` without blind merge or modifying `feat/sahil`
- ✅ Installed `firebase`, `firebase-admin`, `firebase-tools`
- ✅ Integrated Firebase project config (`.firebaserc` -> `orvera-c5fbb`, `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`)
- ✅ Integrated Firebase client/admin/auth/firestore/storage helpers + repository layer
- ✅ Added server-verified patient registration (`POST /api/auth/register`) & Firebase Email/Password login (`/login`, `/register`)
- ✅ Added `scripts/set-user-role.ts`, `scripts/seed-emulator.ts`, `docs/DERMACARE_PHASE1_SETUP.md`
- ⏳ Live `orvera-c5fbb` `.env.local` credentials (awaiting user-provided environment variables)
- ⏳ Deploy Firestore/Storage rules & indexes (held pending user approval)

## Feature 6 — Patient Skin Passport (`/portal`)
- ✅ Server-verified session gate (`src/app/portal/page.tsx`) & HTTP `307` proxy guard (`src/proxy.ts`)
- ✅ Aggregate API (`GET /api/portal/passport`) strictly scoped to `actor.patientId`
- ✅ Overview (welcome, profile, allergies, next appointment, active treatment summary, reminders, quick links)
- ✅ My Progress (doctor-approved photos via private signed/proxy URL, slider + side-by-side compare, approved observations, timeline)
- ✅ My Routine (AM/PM tabs, step completion `POST /api/routines/completions`, adherence, depletion & refill response `POST /api/routines/refills`)
- ✅ Prescriptions (doctor-issued & shared only, document preview modal, secure download `/api/portal/prescriptions/[prescriptionId]?download=1`, plus doctor APIs `/api/prescriptions`)
- ✅ My Treatments (read-only treatment plans, package session progress, session history)
- ✅ Appointments & Messages (upcoming/previous visits, clinic messages, follow-up booking `/api/portal/appointments`, patient messaging `/api/portal/messages`, staff messaging `/api/clinic/messages`)

## Verification
- ✅ `npx tsc --noEmit` (0 errors)
- ✅ `npm run lint` (0 errors, 0 warnings)
- ✅ Unit tests (`tests/*.test.ts` — 31/31 passing across 9 suites)
- ✅ `npm run build` (82/82 routes)
- ⛔ Live browser login against `orvera-c5fbb` Firestore/Auth/Storage (blocked until `.env.local` credentials or downloaded Firebase Emulators are configured)
