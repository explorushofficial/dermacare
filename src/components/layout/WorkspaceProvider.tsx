"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { ROLE_LABELS, type UserRole } from "@/config/permissions";
import { hasPermission } from "@/lib/rbac";
import { withTenant } from "@/lib/tenant";
import {
  DEMO_ACTIVITY,
  DEMO_ANALYTICS_BY_CLINIC,
  DEMO_APPOINTMENTS,
  DEMO_CLINICS,
  DEMO_DOCTORS,
  DEMO_FOLLOWUPS,
  DEMO_NOTIFICATIONS,
  DEMO_PATIENTS,
  type AnalyticsBucket,
  type AppointmentStatus,
  type DemoActivityItem,
  type DemoAppointment,
  type DemoClinic,
  type DemoDoctor,
  type DemoFollowUp,
  type DemoNotification,
  type DemoPatient,
} from "@/data/demo-foundation";

interface QuickAppointmentInput {
  patientName: string;
  mobile: string;
  doctorId: string;
  serviceName: string;
  timeLabel: string;
  visitType: "In-Clinic" | "Walk-In" | "Follow-up";
}

interface WorkspaceContextValue {
  clinics: DemoClinic[];
  activeClinic: DemoClinic;
  setActiveClinicId: (id: string) => void;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  activeUserLabel: string;
  canSeeClinical: boolean;
  sidebarCollapsed: boolean;
  toggleSidebarCollapsed: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  doctors: DemoDoctor[];
  patients: DemoPatient[];
  appointments: DemoAppointment[];
  followUps: DemoFollowUp[];
  activities: DemoActivityItem[];
  notifications: DemoNotification[];
  analytics: Record<"7d" | "14d" | "30d", AnalyticsBucket[]>;
  updateAppointmentStatus: (id: string, nextStatus: AppointmentStatus) => void;
  completeFollowUp: (id: string) => void;
  rescheduleFollowUp: (id: string, dueDateLabel: string) => void;
  addQuickAppointment: (input: QuickAppointmentInput) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const SIDEBAR_STORAGE_KEY = "dermacare.sidebar.collapsed";
const SIDEBAR_SYNC_EVENT = "dermacare:sidebar-sync";

function subscribeSidebarCollapsed(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => callback();
  window.addEventListener("storage", onChange);
  window.addEventListener(SIDEBAR_SYNC_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SIDEBAR_SYNC_EVENT, onChange);
  };
}

function getSidebarCollapsedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function getSidebarCollapsedServerSnapshot(): boolean {
  return false;
}

const ROLE_PERSONA_NAMES: Record<UserRole, string> = {
  dermatologist: "Dr. Meera Patil",
  clinic_admin: "Raghavendra Iyer",
  receptionist: "Anjali Rao",
  assistant_doctor: "Dr. Rohan Deshmukh",
  therapist: "Divya Nair",
  super_admin: "Platform Admin",
  patient: "Kavya Nair",
};

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [activeClinicId, setActiveClinicIdState] = useState<string>(
    DEMO_CLINICS[0].id
  );
  const [activeRole, setActiveRole] = useState<UserRole>("dermatologist");
  const sidebarCollapsed = useSyncExternalStore(
    subscribeSidebarCollapsed,
    getSidebarCollapsedSnapshot,
    getSidebarCollapsedServerSnapshot
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [commandOpen, setCommandOpen] = useState<boolean>(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>("");

  const [patients, setPatients] = useState<DemoPatient[]>(DEMO_PATIENTS);
  const [appointments, setAppointments] =
    useState<DemoAppointment[]>(DEMO_APPOINTMENTS);
  const [followUps, setFollowUps] = useState<DemoFollowUp[]>(DEMO_FOLLOWUPS);
  const [activities, setActivities] =
    useState<DemoActivityItem[]>(DEMO_ACTIVITY);
  const [notifications, setNotifications] =
    useState<DemoNotification[]>(DEMO_NOTIFICATIONS);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    try {
      const current =
        window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(!current));
      window.dispatchEvent(new Event(SIDEBAR_SYNC_EVENT));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const activeClinic = useMemo(
    () =>
      DEMO_CLINICS.find((c) => c.id === activeClinicId) ?? DEMO_CLINICS[0],
    [activeClinicId]
  );

  const setActiveClinicId = useCallback((id: string) => {
    setActiveClinicIdState(id);
    const nextClinic = DEMO_CLINICS.find((c) => c.id === id);
    if (nextClinic) {
      setActivities((prev) => [
        {
          id: `act_${Date.now()}`,
          clinicId: id,
          actorName: ROLE_PERSONA_NAMES.clinic_admin,
          actorRole: "clinic_admin",
          action: "Switched active clinic context to",
          target: `${nextClinic.name} (${nextClinic.branchName})`,
          timestampLabel: "Just now",
          category: "system",
          isDemo: true,
        },
        ...prev,
      ]);
    }
  }, []);

  const canSeeClinical = useMemo(
    () => hasPermission({ role: activeRole }, "clinical:read"),
    [activeRole]
  );

  const scopedDoctors = useMemo(() => {
    const filter = withTenant(activeClinic.id);
    return DEMO_DOCTORS.filter((d) => d.clinicId === filter.clinicId);
  }, [activeClinic.id]);

  const scopedPatients = useMemo(() => {
    const filter = withTenant(activeClinic.id);
    return patients.filter((p) => p.clinicId === filter.clinicId);
  }, [activeClinic.id, patients]);

  const scopedAppointments = useMemo(() => {
    const filter = withTenant(activeClinic.id);
    return appointments.filter((a) => a.clinicId === filter.clinicId);
  }, [activeClinic.id, appointments]);

  const scopedFollowUps = useMemo(() => {
    const filter = withTenant(activeClinic.id);
    return followUps.filter((f) => f.clinicId === filter.clinicId);
  }, [activeClinic.id, followUps]);

  const scopedActivities = useMemo(() => {
    const filter = withTenant(activeClinic.id);
    return activities.filter((act) => {
      if (act.clinicId !== filter.clinicId) return false;
      if (!canSeeClinical && act.category === "clinical") return false;
      return true;
    });
  }, [activeClinic.id, activities, canSeeClinical]);

  const scopedNotifications = useMemo(() => {
    const filter = withTenant(activeClinic.id);
    return notifications.filter((n) => n.clinicId === filter.clinicId);
  }, [activeClinic.id, notifications]);

  const analytics = useMemo(
    () =>
      DEMO_ANALYTICS_BY_CLINIC[activeClinic.id] ??
      DEMO_ANALYTICS_BY_CLINIC[DEMO_CLINICS[0].id],
    [activeClinic.id]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, nextStatus: AppointmentStatus) => {
      let targetApt: DemoAppointment | undefined;
      setAppointments((prev) =>
        prev.map((apt) => {
          if (apt.id !== id) return apt;
          targetApt = apt;
          return { ...apt, status: nextStatus };
        })
      );
      if (targetApt) {
        const apt = targetApt;
        setActivities((prev) => [
          {
            id: `act_${Date.now()}`,
            clinicId: apt.clinicId,
            actorName: ROLE_PERSONA_NAMES[activeRole],
            actorRole: activeRole,
            action: `Updated appointment status to ${nextStatus} for`,
            target: `${apt.patientName} (${apt.timeLabel})`,
            timestampLabel: "Just now",
            category: "appointment",
            isDemo: true,
          },
          ...prev,
        ]);
      }
    },
    [activeRole]
  );

  const completeFollowUp = useCallback(
    (id: string) => {
      let target: DemoFollowUp | undefined;
      setFollowUps((prev) =>
        prev.map((fu) => {
          if (fu.id !== id) return fu;
          target = fu;
          return { ...fu, status: "done" };
        })
      );
      if (target) {
        const fu = target;
        setActivities((prev) => [
          {
            id: `act_${Date.now()}`,
            clinicId: fu.clinicId,
            actorName: ROLE_PERSONA_NAMES[activeRole],
            actorRole: activeRole,
            action: "Completed follow-up for",
            target: `${fu.patientName} (${fu.reason})`,
            timestampLabel: "Just now",
            category: "followup",
            isDemo: true,
          },
          ...prev,
        ]);
      }
    },
    [activeRole]
  );

  const rescheduleFollowUp = useCallback(
    (id: string, dueDateLabel: string) => {
      setFollowUps((prev) =>
        prev.map((fu) =>
          fu.id === id ? { ...fu, dueDateLabel, status: "pending" } : fu
        )
      );
    },
    []
  );

  const addQuickAppointment = useCallback(
    (input: QuickAppointmentInput) => {
      const doctor =
        DEMO_DOCTORS.find((d) => d.id === input.doctorId) ?? scopedDoctors[0];
      const nextIndex = patients.length + 420;
      const patientCode = `PT-2026-000${nextIndex}`;
      const newPatientId = `pat_demo_${Date.now()}`;
      const newPatient: DemoPatient = {
        id: newPatientId,
        clinicId: activeClinic.id,
        patientCode,
        fullName: input.patientName.trim(),
        age: 28,
        gender: "Female",
        mobile: input.mobile.trim(),
        assignedDoctorId: doctor.id,
        assignedDoctorName: doctor.displayName,
        registeredAt: "Just now",
        isNewThisMonth: true,
        allergies: [],
        primaryConcern: input.serviceName,
        status: "Active",
        isDemo: true,
      };
      const newApt: DemoAppointment = {
        id: `apt_demo_${Date.now()}`,
        clinicId: activeClinic.id,
        patientId: newPatientId,
        patientName: newPatient.fullName,
        patientCode,
        doctorId: doctor.id,
        doctorName: doctor.displayName,
        timeLabel: input.timeLabel,
        durationMin: 20,
        serviceName: input.serviceName,
        visitType: input.visitType,
        tokenNo: input.visitType === "Walk-In" ? `W-0${scopedAppointments.length + 1}` : undefined,
        status: input.visitType === "Walk-In" ? "Checked In" : "Confirmed",
        operationalNote: "Added via quick booking (demo session)",
        isDemo: true,
      };

      setPatients((prev) => [newPatient, ...prev]);
      setAppointments((prev) => [...prev, newApt]);
      setActivities((prev) => [
        {
          id: `act_${Date.now()}`,
          clinicId: activeClinic.id,
          actorName: ROLE_PERSONA_NAMES[activeRole],
          actorRole: activeRole,
          action: "Booked quick appointment for",
          target: `${newPatient.fullName} (${input.timeLabel})`,
          timestampLabel: "Just now",
          category: "appointment",
          isDemo: true,
        },
        ...prev,
      ]);
    },
    [
      activeClinic.id,
      activeRole,
      patients.length,
      scopedAppointments.length,
      scopedDoctors,
    ]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.clinicId === activeClinic.id ? { ...n, read: true } : n
      )
    );
  }, [activeClinic.id]);

  const activeUserLabel = `${ROLE_PERSONA_NAMES[activeRole]} · ${ROLE_LABELS[activeRole]}`;

  const value: WorkspaceContextValue = {
    clinics: DEMO_CLINICS,
    activeClinic,
    setActiveClinicId,
    activeRole,
    setActiveRole,
    activeUserLabel,
    canSeeClinical,
    sidebarCollapsed,
    toggleSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    commandOpen,
    setCommandOpen,
    globalSearchQuery,
    setGlobalSearchQuery,
    doctors: scopedDoctors,
    patients: scopedPatients,
    appointments: scopedAppointments,
    followUps: scopedFollowUps,
    activities: scopedActivities,
    notifications: scopedNotifications,
    analytics,
    updateAppointmentStatus,
    completeFollowUp,
    rescheduleFollowUp,
    addQuickAppointment,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
