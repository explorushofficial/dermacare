import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { PortalNavbar } from "@/components/portal/PortalNavbar";
import { SkinPassportClient } from "@/components/portal/SkinPassportClient";
import { PublicFooter } from "@/components/public/PublicFooter";
import { getSessionActor } from "@/lib/firebase/auth";
import {
  buildPatientSkinPassport,
  type SkinPassportPayload,
} from "@/lib/repositories/passport";

async function PatientPortalGate() {
  await io();
  const actor = await getSessionActor();
  if (!actor) {
    redirect("/login");
  }
  if (actor.role !== "patient") {
    redirect("/clinic/dashboard");
  }

  let initialData: SkinPassportPayload | null = null;
  let initialError: string | null = null;
  try {
    initialData = await buildPatientSkinPassport(actor);
  } catch (err) {
    initialError =
      err instanceof Error ? err.message : "Failed to load Skin Passport.";
  }

  return (
    <SkinPassportClient initialData={initialData} initialError={initialError} />
  );
}

export default function PatientPortalPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PortalNavbar />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-[1200px] px-4 py-12 text-center text-sm text-[#5E6661]">
              Verifying your Skin Passport session...
            </div>
          }
        >
          <PatientPortalGate />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
