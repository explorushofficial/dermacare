import React from "react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PatientAppointmentsClient } from "@/components/portal/PatientAppointmentsClient";

export default function PatientPortalAppointmentsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 px-4 py-8 sm:px-6">
        <PatientAppointmentsClient />
      </main>
      <PublicFooter />
    </div>
  );
}
