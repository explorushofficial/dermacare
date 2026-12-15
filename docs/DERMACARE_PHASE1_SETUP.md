# Dermacare — Firebase & Skin Passport Setup Guide

## 1. Required Environment Variables (`.env.local`)

Copy [.env.example](file:///c:/Users/neera/dermacare/.env.example) to `.env.local` and supply values for project **`orvera-c5fbb`**:

* **App / Session:** `APP_BASE_URL`, `AUTH_SECRET` (minimum 32-byte random secret), `CLINIC_ID=dr-meera-patil-clinic`
* **Firebase Client SDK:** `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID=orvera-c5fbb`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`
* **Firebase Admin SDK (server only):** `FIREBASE_PROJECT_ID=orvera-c5fbb`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (escape newlines as `\n`), `FIREBASE_STORAGE_BUCKET`
* **Optional Messaging / Payments:** `WHATSAPP_*`, `EMAIL_*`, `SMS_*`, `RAZORPAY_*` (when omitted, UI displays `"Not connected"`).

Verify configuration without printing secrets:
```bash
npx tsx scripts/verify-firebase-env.ts
```

## 2. Running Locally with Firebase Emulator Suite

1. Set emulator flags in `.env.local`:
   * `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`
   * `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`
   * `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`
   * `FIREBASE_STORAGE_BUCKET=orvera-c5fbb.appspot.com`
   * `FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199`
2. Start emulators: `npx firebase emulators:start --only auth,firestore,storage`
3. Seed emulator test data (`isDemo: true`): `npx tsx scripts/seed-emulator.ts`
4. Start Next.js: `npm run dev`

## 3. Deploying Rules & Indexes (Only After Explicit Review)

```bash
npx firebase deploy --only firestore:rules,firestore:indexes,storage
```

## 4. Assigning Doctor / Staff Custom Claims

```bash
npx tsx scripts/set-user-role.ts --uid <FIREBASE_UID> --role dermatologist --name "Dr. Meera Patil"
```

## 5. Compliance & Legal Review Note

Dermacare implements technical privacy controls (role-based access, consent gating, private photo storage, signed URLs, and append-only `auditLogs`). A formal legal and DPDP Act / healthcare privacy compliance review is still required before onboarding real patients.
