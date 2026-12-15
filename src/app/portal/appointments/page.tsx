import React from "react";
import { PortalNavbar } from "@/components/portal/PortalNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PatientAppointmentsClient } from "@/components/portal/PatientAppointmentsClient";

export default function PatientPortalAppointmentsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PortalNavbar />
      <main className="flex-1 px-4 py-8 sm:px-6">
        <PatientAppointmentsClient />
      </main>
      <PublicFooter />
    </div>
  );
}
