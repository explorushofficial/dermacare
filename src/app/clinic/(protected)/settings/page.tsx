import { ClinicShell } from "@/components/clinic/ClinicShell";
import { StaffInvitesPanel } from "@/components/clinic/StaffInvitesPanel";
import { AdminSchedulingPanel } from "@/components/scheduling/AdminSchedulingPanel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CLINIC_DOCTOR, SINGLE_CLINIC_INFO } from "@/data/public-site";
import { getIntegrationStatuses } from "@/lib/env";

export default function ClinicSettingsPage() {
  const integrations = getIntegrationStatuses();
  const firebaseConfigured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);

  return (
    <ClinicShell featureKey="settings">
      <div className="space-y-6">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1F2421]">
            Clinic Settings
          </h1>
          <p className="text-xs text-[#5E6661]">
            Single-clinic configuration for {SINGLE_CLINIC_INFO.name} ({SINGLE_CLINIC_INFO.clinicId})
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
            <h2 className="text-base font-semibold text-[#1F2421]">
              Clinic &amp; Lead Dermatologist
            </h2>
            <dl className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[#5E6661]">Clinic Name</dt>
                <dd className="font-medium">{SINGLE_CLINIC_INFO.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5E6661]">Clinic ID</dt>
                <dd className="font-mono text-xs">{SINGLE_CLINIC_INFO.clinicId}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5E6661]">Dermatologist</dt>
                <dd className="font-medium">
                  {CLINIC_DOCTOR.displayName} ({CLINIC_DOCTOR.registrationNo})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5E6661]">Working Hours</dt>
                <dd className="font-medium">{SINGLE_CLINIC_INFO.workingHours}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
            <h2 className="text-base font-semibold text-[#1F2421]">
              Backend &amp; Messaging Integrations
            </h2>
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-xs">
                <span className="font-semibold">Firebase Project (Auth/Firestore/Storage)</span>
                <StatusBadge status={firebaseConfigured ? "Connected" : "Not connected"} />
              </div>
              {integrations
                .filter((i) => i.key === "whatsapp" || i.key === "sms" || i.key === "email")
                .map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold">{item.name}</span>
                    <StatusBadge status={item.connected ? "Connected" : "Not connected"} />
                  </div>
                ))}
            </div>
          </section>
        </div>

        <StaffInvitesPanel />

        <AdminSchedulingPanel />
      </div>
    </ClinicShell>
  );
}
