"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import type { AuthenticatedUser } from "@/lib/clinic-roles";
import {
  DEFAULT_RADAR_RULES,
  runRadarDetection,
  type RadarRuleConfig,
} from "@/lib/radar";
import {
  CLINIC_DEMO_OBSERVATIONS,
  CLINIC_DEMO_PATIENTS,
  CLINIC_DEMO_PHOTOS,
  CLINIC_DEMO_RADAR_TASKS,
  CLINIC_DEMO_REFILLS,
  CLINIC_DEMO_ROUTINES,
  CLINIC_TODAY_APPOINTMENTS,
  type ClinicAppointmentItem,
  type ClinicPatientRecord,
  type ClinicPhotoRecord,
  type ContactAttemptRecord,
  type FaceBodyObservation,
  type FollowUpTaskRecord,
  type PatientRoutineRecord,
  type RefillReminderRecord,
  type RoutineStepRecord,
} from "@/data/clinic-features-demo";

interface ClinicAuditItem {
  id: string;
  at: string;
  actor: string;
  summary: string;
}

interface ClinicContextValue {
  session: AuthenticatedUser;
  patients: ClinicPatientRecord[];
  selectedPatientId: string;
  setSelectedPatientId: (id: string) => void;
  photos: ClinicPhotoRecord[];
  observations: FaceBodyObservation[];
  routines: PatientRoutineRecord[];
  completions: Record<string, number[]>;
  refills: RefillReminderRecord[];
  radarTasks: FollowUpTaskRecord[];
  radarRules: RadarRuleConfig;
  appointments: ClinicAppointmentItem[];
  auditLog: ClinicAuditItem[];
  recordConsent: (
    patientId: string,
    type: "clinicalPhotography" | "shareWithPatientPortal" | "communication"
  ) => void;
  addClinicalPhoto: (
    photo: Omit<ClinicPhotoRecord, "id" | "isDemo" | "status" | "sharedWithPatient">
  ) => void;
  togglePhotoShared: (photoId: string, nextShared: boolean) => void;
  addObservation: (obs: Omit<FaceBodyObservation, "id" | "isDemo" | "recordedAt">) => void;
  publishRoutineVersion: (
    patientId: string,
    period: "AM" | "PM",
    doctorInstructions: string,
    durationDays: number,
    steps: RoutineStepRecord[]
  ) => void;
  toggleCompletionStep: (routineId: string, stepOrder: number) => void;
  updateRefillStatus: (
    refillId: string,
    status: RefillReminderRecord["status"],
    note?: string
  ) => void;
  updateRadarRules: (next: RadarRuleConfig) => void;
  runRadarScanNow: () => number;
  addRadarContactAttempt: (
    taskId: string,
    attempt: Omit<ContactAttemptRecord, "id" | "taskId" | "at" | "loggedBy" | "deliveryVerified">
  ) => void;
  updateRadarTaskStatus: (
    taskId: string,
    status: FollowUpTaskRecord["status"],
    nextFollowUpDate?: string
  ) => void;
  updateAppointmentStatus: (
    appointmentId: string,
    status: ClinicAppointmentItem["status"]
  ) => void;
  addDemoPatient: (input: {
    fullName: string;
    age: number;
    gender: "Female" | "Male" | "Other";
    mobile: string;
    email: string;
    concern: string;
  }) => ClinicPatientRecord;
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

export function ClinicStateProvider({
  session,
  children,
}: {
  session: AuthenticatedUser;
  children: React.ReactNode;
}) {
  const [patients, setPatients] = useState<ClinicPatientRecord[]>(CLINIC_DEMO_PATIENTS);
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    CLINIC_DEMO_PATIENTS[0].id
  );
  const [photos, setPhotos] = useState<ClinicPhotoRecord[]>(CLINIC_DEMO_PHOTOS);
  const [observations, setObservations] =
    useState<FaceBodyObservation[]>(CLINIC_DEMO_OBSERVATIONS);
  const [routines, setRoutines] = useState<PatientRoutineRecord[]>(CLINIC_DEMO_ROUTINES);
  const [completions, setCompletions] = useState<Record<string, number[]>>({
    rt_pat1_am_v2: [1, 2],
    rt_pat1_pm_v2: [1],
  });
  const [refills, setRefills] = useState<RefillReminderRecord[]>(CLINIC_DEMO_REFILLS);
  const [radarTasks, setRadarTasks] =
    useState<FollowUpTaskRecord[]>(CLINIC_DEMO_RADAR_TASKS);
  const [radarRules, setRadarRules] =
    useState<RadarRuleConfig>(DEFAULT_RADAR_RULES);
  const [appointments, setAppointments] =
    useState<ClinicAppointmentItem[]>(CLINIC_TODAY_APPOINTMENTS);
  const [auditLog, setAuditLog] = useState<ClinicAuditItem[]>([
    {
      id: "aud_init_1",
      at: "Today, 10:15 AM",
      actor: "Dr. Meera Patil",
      summary: "Approved Week 8 front comparison photo for Kavya Nair",
    },
    {
      id: "aud_init_2",
      at: "Today, 09:40 AM",
      actor: "Anjali Rao",
      summary: "Checked in Priya Venkatesh for Mandelic Peel Session 2",
    },
  ]);

  const appendAudit = useCallback(
    (summary: string) => {
      setAuditLog((prev) => [
        {
          id: `aud_${Date.now()}`,
          at: "Just now",
          actor: session.displayName,
          summary,
        },
        ...prev,
      ]);
    },
    [session.displayName]
  );

  const recordConsent = useCallback(
    (
      patientId: string,
      type: "clinicalPhotography" | "shareWithPatientPortal" | "communication"
    ) => {
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? {
                ...p,
                consents: {
                  ...p.consents,
                  [type]: true,
                  recordedAt: "Today",
                  textVersion: "v2.1-DPDP",
                },
              }
            : p
        )
      );
      appendAudit(`Recorded ${type} consent for patient ${patientId}`);
    },
    [appendAudit]
  );

  const addClinicalPhoto = useCallback(
    (
      photo: Omit<ClinicPhotoRecord, "id" | "isDemo" | "status" | "sharedWithPatient">
    ) => {
      const created: ClinicPhotoRecord = {
        ...photo,
        id: `ph_${Date.now()}`,
        sharedWithPatient: false,
        status: "uploaded",
        isDemo: true,
      };
      setPhotos((prev) => [created, ...prev]);
      appendAudit(
        `Uploaded ${photo.viewType} photo (${photo.stageLabel}) for ${photo.patientId}`
      );
    },
    [appendAudit]
  );

  const togglePhotoShared = useCallback(
    (photoId: string, nextShared: boolean) => {
      setPhotos((prev) =>
        prev.map((ph) =>
          ph.id === photoId
            ? {
                ...ph,
                sharedWithPatient: nextShared,
                status: nextShared ? "approved" : "reviewed",
                sharedAt: nextShared ? "Today" : undefined,
                sharedBy: nextShared ? session.displayName : undefined,
              }
            : ph
        )
      );
      appendAudit(
        `${nextShared ? "Approved patient visibility" : "Revoked patient visibility"} for photo ${photoId}`
      );
    },
    [appendAudit, session.displayName]
  );

  const addObservation = useCallback(
    (obs: Omit<FaceBodyObservation, "id" | "isDemo" | "recordedAt">) => {
      const created: FaceBodyObservation = {
        ...obs,
        id: `obs_${Date.now()}`,
        recordedAt: "Today",
        isDemo: true,
      };
      setObservations((prev) => [created, ...prev]);
      appendAudit(
        `Recorded ${obs.mapType} observation on ${obs.regionLabel} (${obs.condition})`
      );
    },
    [appendAudit]
  );

  const publishRoutineVersion = useCallback(
    (
      patientId: string,
      period: "AM" | "PM",
      doctorInstructions: string,
      durationDays: number,
      steps: RoutineStepRecord[]
    ) => {
      setRoutines((prev) => {
        const existingCurrent = prev.filter(
          (r) => r.patientId === patientId && r.period === period && r.status === "published"
        );
        const maxVersion = existingCurrent.reduce(
          (m, r) => Math.max(m, r.version),
          0
        );
        const archivedPrev = prev.map((r) =>
          r.patientId === patientId && r.period === period && r.status === "published"
            ? { ...r, status: "archived" as const }
            : r
        );
        const nextRoutine: PatientRoutineRecord = {
          id: `rt_${patientId}_${period.toLowerCase()}_v${maxVersion + 1}`,
          patientId,
          period,
          status: "published",
          version: maxVersion + 1,
          startDateIso: new Date().toISOString().slice(0, 10),
          durationDays,
          doctorInstructions,
          publishedAt: "Today",
          steps: steps.map((s, idx) => ({ ...s, order: idx + 1 })),
          isDemo: true,
        };
        return [nextRoutine, ...archivedPrev];
      });
      appendAudit(`Published ${period} routine update for patient ${patientId}`);
    },
    [appendAudit]
  );

  const toggleCompletionStep = useCallback(
    (routineId: string, stepOrder: number) => {
      setCompletions((prev) => {
        const current = prev[routineId] ?? [];
        const exists = current.includes(stepOrder);
        return {
          ...prev,
          [routineId]: exists
            ? current.filter((n) => n !== stepOrder)
            : [...current, stepOrder],
        };
      });
    },
    []
  );

  const updateRefillStatus = useCallback(
    (
      refillId: string,
      status: RefillReminderRecord["status"],
      note?: string
    ) => {
      setRefills((prev) =>
        prev.map((r) =>
          r.id === refillId ? { ...r, status, clinicNote: note ?? r.clinicNote } : r
        )
      );
      appendAudit(`Updated refill reminder ${refillId} to ${status}`);
    },
    [appendAudit]
  );

  const updateRadarRules = useCallback(
    (next: RadarRuleConfig) => {
      setRadarRules(next);
      appendAudit("Updated Drop-Off Radar threshold rules");
    },
    [appendAudit]
  );

  const runRadarScanNow = useCallback(() => {
    const candidates = patients.map((p) => ({
      patientId: p.id,
      patientName: p.fullName,
      patientCode: p.patientCode,
      hasFutureAppointment: Boolean(p.nextAppointmentLabel),
      activePackage: p.activePlan
        ? {
            id: p.activePlan.id,
            name: p.activePlan.name,
            totalSessions: p.activePlan.totalSessions,
            usedSessions: p.activePlan.usedSessions,
            intervalDays: p.activePlan.intervalDays,
            daysSinceLastSession: p.id === "pat_2" ? 35 : 14,
            timeSensitive: p.id === "pat_2",
          }
        : undefined,
      daysSinceLastVisit: p.id === "pat_4" ? 62 : 12,
    }));

    const detected = runRadarDetection(candidates, radarRules);
    let added = 0;

    setRadarTasks((prev) => {
      const existingKeys = new Set(prev.map((t) => t.dedupeKey));
      const newOnes: FollowUpTaskRecord[] = [];
      for (const item of detected) {
        if (!existingKeys.has(item.dedupeKey)) {
          added += 1;
          const pat = patients.find((p) => p.id === item.patientId);
          newOnes.push({
            id: `rad_${Date.now()}_${added}`,
            patientId: item.patientId,
            patientName: item.patientName,
            patientCode: item.patientCode,
            mobile: pat?.mobile ?? "",
            type: item.type,
            dedupeKey: item.dedupeKey,
            treatmentOrPackage: item.sourceName,
            lastAppointmentDate: pat?.activePlan?.lastCompletedLabel ?? "Recent",
            lastCompletedSession: pat?.activePlan
              ? `Session ${pat.activePlan.usedSessions}`
              : "Consultation",
            remainingSessionsLabel:
              item.remainingSessions !== undefined && item.totalSessions
                ? `${item.remainingSessions} of ${item.totalSessions} left`
                : "Follow-up",
            expectedNextSession: "Overdue",
            daysOverdue: item.daysOverdue,
            priority: item.priority,
            assignedTo: "Anjali Rao (Front Desk)",
            status: "pending",
            notes: "Generated by Drop-Off Radar rule scan",
            attempts: [],
            isDemo: true,
          });
        }
      }
      return [...newOnes, ...prev];
    });

    appendAudit(`Ran Drop-Off Radar scan (${detected.length} rule matches evaluated)`);
    return detected.length;
  }, [appendAudit, patients, radarRules]);

  const addRadarContactAttempt = useCallback(
    (
      taskId: string,
      attempt: Omit<
        ContactAttemptRecord,
        "id" | "taskId" | "at" | "loggedBy" | "deliveryVerified"
      >
    ) => {
      const entry: ContactAttemptRecord = {
        ...attempt,
        id: `att_${Date.now()}`,
        taskId,
        at: "Just now",
        loggedBy: session.displayName,
        deliveryVerified: false,
      };
      setRadarTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: t.status === "pending" ? "contacted" : t.status,
                attempts: [entry, ...t.attempts],
              }
            : t
        )
      );
      appendAudit(`Logged ${attempt.channel} contact attempt for task ${taskId}`);
    },
    [appendAudit, session.displayName]
  );

  const updateRadarTaskStatus = useCallback(
    (
      taskId: string,
      status: FollowUpTaskRecord["status"],
      nextFollowUpDate?: string
    ) => {
      setRadarTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status,
                nextFollowUpDate: nextFollowUpDate ?? t.nextFollowUpDate,
              }
            : t
        )
      );
      appendAudit(`Updated Drop-Off Radar task ${taskId} to ${status}`);
    },
    [appendAudit]
  );

  const updateAppointmentStatus = useCallback(
    (appointmentId: string, status: ClinicAppointmentItem["status"]) => {
      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? { ...a, status } : a))
      );
      appendAudit(`Updated appointment ${appointmentId} status to ${status}`);
    },
    [appendAudit]
  );

  const addDemoPatient = useCallback(
    (input: {
      fullName: string;
      age: number;
      gender: "Female" | "Male" | "Other";
      mobile: string;
      email: string;
      concern: string;
    }): ClinicPatientRecord => {
      const created: ClinicPatientRecord = {
        id: `pat_${Date.now()}`,
        clinicId: "dr-meera-patil-clinic",
        patientCode: `PT-2026-000${patients.length + 415}`,
        fullName: input.fullName,
        age: input.age,
        gender: input.gender,
        mobile: input.mobile,
        email: input.email,
        assignedDoctor: "Dr. Meera Patil",
        registeredAt: "Just now",
        isNewThisMonth: true,
        allergies: [],
        concerns: [input.concern],
        consents: {
          clinicalPhotography: false,
          shareWithPatientPortal: false,
          marketingUse: false,
          communication: true,
        },
        isDemo: true,
      };
      setPatients((prev) => [created, ...prev]);
      appendAudit(`Registered demo patient ${created.fullName} (${created.patientCode})`);
      return created;
    },
    [appendAudit, patients.length]
  );

  return (
    <ClinicContext.Provider
      value={{
        session,
        patients,
        selectedPatientId,
        setSelectedPatientId,
        photos,
        observations,
        routines,
        completions,
        refills,
        radarTasks,
        radarRules,
        appointments,
        auditLog,
        recordConsent,
        addClinicalPhoto,
        togglePhotoShared,
        addObservation,
        publishRoutineVersion,
        toggleCompletionStep,
        updateRefillStatus,
        updateRadarRules,
        runRadarScanNow,
        addRadarContactAttempt,
        updateRadarTaskStatus,
        updateAppointmentStatus,
        addDemoPatient,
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
