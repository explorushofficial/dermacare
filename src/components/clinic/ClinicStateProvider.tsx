"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { AuthenticatedUser } from "@/lib/clinic-roles";
import type { Patient } from "@/types/domain";
import type { AppointmentRecord } from "@/types/scheduling";

interface ClinicContextValue {
  session: AuthenticatedUser;
  patients: Patient[];
  appointments: AppointmentRecord[];
  selectedPatientId: string;
  setSelectedPatientId: (id: string) => void;
  loading: boolean;
  error: string | null;
  refreshPatients: (query?: string) => Promise<void>;
  refreshAppointments: () => Promise<void>;
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

export function ClinicStateProvider({
  session,
  children,
}: {
  session: AuthenticatedUser;
  children: React.ReactNode;
}) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refreshPatients = useCallback(async (query?: string) => {
    const qs = query?.trim()
      ? `?q=${encodeURIComponent(query.trim())}&limit=100`
      : "?limit=100";
    const res = await fetch(`/api/patients${qs}`, { cache: "no-store" });
    const json = (await res.json()) as {
      patients?: Patient[];
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(json.error?.message || "Failed to load patients from Firebase.");
    }
    const list = json.patients ?? [];
    setPatients(list);
    setSelectedPatientId((prev) =>
      prev && list.some((p) => p.id === prev) ? prev : list[0]?.id ?? ""
    );
  }, []);

  const refreshAppointments = useCallback(async () => {
    const res = await fetch("/api/scheduling/appointments", {
      cache: "no-store",
    });
    const json = (await res.json()) as {
      data?: { appointments?: AppointmentRecord[] };
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(
        json.error?.message || "Failed to load appointments from Firebase."
      );
    }
    setAppointments(json.data?.appointments ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoading(true);
      setError(null);
      try {
        await Promise.all([refreshPatients(), refreshAppointments()]);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load clinic workspace data."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadAll();
    return () => {
      active = false;
    };
  }, [refreshAppointments, refreshPatients]);

  return (
    <ClinicContext.Provider
      value={{
        session,
        patients,
        appointments,
        selectedPatientId,
        setSelectedPatientId,
        loading,
        error,
        refreshPatients,
        refreshAppointments,
      }}
    >
      {children}
    </ClinicContext.Provider>
  );
}

export function useClinicState(): ClinicContextValue {
  const ctx = useContext(ClinicContext);
  if (!ctx) {
    throw new Error("useClinicState must be used inside ClinicStateProvider");
  }
  return ctx;
}
