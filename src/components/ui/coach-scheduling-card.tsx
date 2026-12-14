"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface SchedulingTimeSlot {
  id?: string;
  time: string;
  available: boolean;
}

export interface SchedulingDaySchedule {
  date: string; // e.g. "Aug 17" or YYYY-MM-DD key in dateKey
  dateKey?: string;
  dayName: string;
  dayNumber: number;
  slots: SchedulingTimeSlot[];
  hasAvailability: boolean;
  statusLabel?: string;
}

export interface SchedulingSpecialist {
  name: string;
  initials?: string;
  title: string;
  location: string;
  rating?: number;
  reviewCount?: number;
  verified?: boolean;
  registrationNo?: string;
  imageUrl?: string;
  priceLabel?: string;
  durationLabel?: string;
}

export interface CoachSchedulingProps {
  coach?: SchedulingSpecialist;
  locations?: string[];
  selectedLocation?: string;
  weekRangeLabel?: string;
  canNavigatePrev?: boolean;
  weekSchedule?: SchedulingDaySchedule[];
  loadingSchedule?: boolean;
  onLocationChange?: (location: string) => void;
  onTimeSlotSelect?: (day: SchedulingDaySchedule, slot: SchedulingTimeSlot) => void;
  onWeekChange?: (direction: "prev" | "next") => void;
  onConfirmBooking?: (selection: {
    day: SchedulingDaySchedule;
    slot: SchedulingTimeSlot;
    location: string;
  }) => Promise<void> | void;
  onCancel?: () => void;
  confirmationExtraContent?: React.ReactNode;
  confirmedContent?: React.ReactNode;
  confirmDisabled?: boolean;
  isSubmitting?: boolean;
  confirmError?: string | null;
  enableAnimations?: boolean;
  className?: string;
}

const defaultCoach: SchedulingSpecialist = {
  name: "Dr. Meera Patil",
  initials: "MP",
  title: "Consultant Dermatologist",
  location: "Bengaluru",
  verified: true,
  registrationNo: "KMC-89412",
  priceLabel: "₹800",
  durationLabel: "30 min",
};

const defaultLocations = [
  "Indiranagar Main Clinic",
  "Kothrud Derm Studio",
];

const defaultWeekSchedule: SchedulingDaySchedule[] = [
  {
    date: "Mon",
    dateKey: "sample-mon",
    dayName: "Monday",
    dayNumber: 1,
    hasAvailability: false,
    statusLabel: "Select live dates",
    slots: [],
  },
];

export function CoachSchedulingCard({
  coach = defaultCoach,
  locations = defaultLocations,
  selectedLocation: controlledLocation,
  weekRangeLabel = "Upcoming 6 Days",
  canNavigatePrev = true,
  weekSchedule = defaultWeekSchedule,
  loadingSchedule = false,
  onLocationChange,
  onTimeSlotSelect,
  onWeekChange,
  onConfirmBooking,
  onCancel,
  confirmationExtraContent,
  confirmedContent,
  confirmDisabled = false,
  isSubmitting = false,
  confirmError = null,
  enableAnimations = true,
  className,
}: CoachSchedulingProps) {
  const [uncontrolledLocation, setUncontrolledLocation] = useState(
    locations[0] ?? ""
  );
  const selectedLocation = controlledLocation ?? uncontrolledLocation;

  const [isLocationDropdownOpen, setIsLocationDropdownOpen] = useState(false);
  const [showConfirmationView, setShowConfirmationView] = useState(false);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<{
    day: SchedulingDaySchedule;
    slot: SchedulingTimeSlot;
  } | null>(null);

  const shouldReduceMotion = useReducedMotion();
  const shouldAnimate = enableAnimations && !shouldReduceMotion;
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsLocationDropdownOpen(false);
      }
    };
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsLocationDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscapeKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscapeKey);
    };
  }, []);

  const handleLocationChange = (location: string) => {
    setUncontrolledLocation(location);
    setIsLocationDropdownOpen(false);
    setSelectedTimeSlot(null);
    setShowConfirmationView(false);
    onLocationChange?.(location);
  };

  const handleTimeSlotClick = (
    day: SchedulingDaySchedule,
    slot: SchedulingTimeSlot
  ) => {
    setSelectedTimeSlot({ day, slot });
    setShowConfirmationView(true);
    onTimeSlotSelect?.(day, slot);
  };

  const handleBackToMain = () => {
    setShowConfirmationView(false);
  };

  const handleNextOrConfirm = async () => {
    if (!selectedTimeSlot) {
      const firstOpenDay = weekSchedule.find(
        (d) => d.hasAvailability && d.slots.some((s) => s.available)
      );
      const firstSlot = firstOpenDay?.slots.find((s) => s.available);
      if (firstOpenDay && firstSlot) {
        handleTimeSlotClick(firstOpenDay, firstSlot);
      }
      return;
    }
    setShowConfirmationView(true);
  };

  const handleConfirmClick = async () => {
    if (!selectedTimeSlot) return;
    if (onConfirmBooking) {
      await onConfirmBooking({
        day: selectedTimeSlot.day,
        slot: selectedTimeSlot.slot,
        location: selectedLocation,
      });
    } else {
      setShowConfirmationView(false);
      setSelectedTimeSlot(null);
    }
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06, delayChildren: 0.05 },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 8 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { type: "spring", stiffness: 360, damping: 28 },
    },
  };

  const priceDisplay = coach.priceLabel ?? "—";
  const initials =
    coach.initials ||
    coach.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? "")
      .join("");

  return (
    <motion.div
      variants={shouldAnimate ? containerVariants : undefined}
      initial={shouldAnimate ? "hidden" : "visible"}
      animate="visible"
      className={cn(
        "bg-card text-card-foreground rounded-2xl border border-border shadow-card overflow-visible w-full max-w-2xl relative",
        className
      )}
    >
      <AnimatePresence mode="wait">
        {confirmedContent ? (
          <motion.div
            key="confirmed-panel"
            initial={shouldAnimate ? { opacity: 0, y: 14 } : undefined}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldAnimate ? { opacity: 0, y: -14 } : undefined}
            className="p-6"
          >
            {confirmedContent}
          </motion.div>
        ) : !showConfirmationView ? (
          <motion.div
            key="schedule-panel"
            initial={shouldAnimate ? { opacity: 0, y: -10 } : undefined}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldAnimate ? { opacity: 0, y: -16 } : undefined}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
          >
            {/* Specialist Profile Header */}
            <motion.div
              variants={shouldAnimate ? itemVariants : undefined}
              className="p-5 sm:p-6 pb-5"
            >
              <div className="flex items-start justify-between gap-4 sm:gap-6">
                <div className="shrink-0">
                  {coach.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={coach.imageUrl}
                      alt={coach.name}
                      className="h-14 w-14 sm:h-16 sm:w-16 rounded-xl object-cover border border-border"
                    />
                  ) : (
                    <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-xl bg-primary text-primary-foreground text-base sm:text-lg font-semibold">
                      {initials}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-semibold text-foreground truncate">
                      {coach.name}
                    </h2>
                    {coach.verified && coach.registrationNo && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Verified · {coach.registrationNo}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-muted-foreground">
                    {coach.rating !== undefined && coach.reviewCount !== undefined && (
                      <>
                        <div className="flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          <span className="font-medium text-foreground">
                            {coach.rating.toFixed(1)}
                          </span>
                          <span>({coach.reviewCount} reviews)</span>
                        </div>
                        <span>•</span>
                      </>
                    )}
                    <span>{coach.title}</span>
                    <span>•</span>
                    <span>{coach.location}</span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wide">
                    Per Visit
                  </p>
                  <p className="mt-0.5 text-xl sm:text-2xl font-bold text-primary tabular-nums">
                    {priceDisplay}
                  </p>
                  {coach.durationLabel && (
                    <p className="text-[11px] text-muted-foreground">
                      {coach.durationLabel}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>

            {/* Branch / Location Selector */}
            <motion.div
              variants={shouldAnimate ? itemVariants : undefined}
              className="px-5 sm:px-6 pb-4 relative z-40"
            >
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                Choose clinic branch
              </label>
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsLocationDropdownOpen((v) => !v)}
                  aria-expanded={isLocationDropdownOpen}
                  aria-haspopup="listbox"
                  className="w-full flex items-center justify-between p-3 bg-muted rounded-xl border border-border hover:border-primary/40 transition-colors text-left text-sm"
                >
                  <span className="font-medium text-foreground truncate">
                    {selectedLocation || "Select clinic branch"}
                  </span>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-muted-foreground shrink-0 transition-transform",
                      isLocationDropdownOpen && "rotate-180"
                    )}
                  />
                </button>

                <AnimatePresence>
                  {isLocationDropdownOpen && (
                    <motion.div
                      initial={shouldAnimate ? { opacity: 0, y: -8 } : undefined}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldAnimate ? { opacity: 0, y: -8 } : undefined}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full left-0 right-0 mt-1.5 bg-card border border-border rounded-xl shadow-elevated z-50 overflow-hidden"
                      role="listbox"
                    >
                      {locations.map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => handleLocationChange(loc)}
                          role="option"
                          aria-selected={loc === selectedLocation}
                          className={cn(
                            "w-full text-left px-3.5 py-2.5 text-sm transition-colors hover:bg-muted",
                            loc === selectedLocation
                              ? "font-semibold text-primary bg-primary-soft/50"
                              : "text-foreground"
                          )}
                        >
                          {loc}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            <div className="mx-5 sm:mx-6 border-t border-border" />

            {/* Week Navigation */}
            <motion.div
              variants={shouldAnimate ? itemVariants : undefined}
              className="px-5 sm:px-6 py-4"
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={!canNavigatePrev}
                  onClick={() => onWeekChange?.("prev")}
                  aria-label="Previous week"
                  className="p-2 hover:bg-muted rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  <ChevronLeft className="w-5 h-5 text-muted-foreground" />
                </button>

                <h3 className="text-sm sm:text-base font-semibold text-foreground">
                  {weekRangeLabel}
                </h3>

                <button
                  type="button"
                  onClick={() => onWeekChange?.("next")}
                  aria-label="Next week"
                  className="p-2 hover:bg-muted rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>
            </motion.div>

            {/* Daily Schedule Slots */}
            <motion.div
              variants={shouldAnimate ? itemVariants : undefined}
              className="px-5 sm:px-6 pb-6 space-y-4"
            >
              {loadingSchedule ? (
                <div className="rounded-xl border border-border bg-muted/60 py-8 text-center text-xs text-muted-foreground">
                  Checking real-time Firestore availability...
                </div>
              ) : (
                weekSchedule.map((day) => (
                  <div
                    key={day.dateKey ?? day.date}
                    className="space-y-2.5 border-b border-border/60 pb-3.5 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-foreground">
                        {day.dayName}, {day.date}
                      </h4>
                      {!day.hasAvailability && (
                        <span className="text-xs text-muted-foreground">
                          {day.statusLabel || "No Availability"}
                        </span>
                      )}
                    </div>

                    {day.hasAvailability && (
                      <div className="flex flex-wrap gap-2">
                        {day.slots.map((slot) => {
                          const isSelected =
                            selectedTimeSlot?.day.date === day.date &&
                            selectedTimeSlot?.slot.time === slot.time;
                          return (
                            <motion.button
                              key={`${day.dateKey ?? day.date}-${slot.id ?? slot.time}`}
                              type="button"
                              whileHover={
                                shouldAnimate && slot.available
                                  ? { scale: 1.04, y: -1 }
                                  : undefined
                              }
                              whileTap={
                                shouldAnimate && slot.available
                                  ? { scale: 0.97 }
                                  : undefined
                              }
                              onClick={() =>
                                slot.available && handleTimeSlotClick(day, slot)
                              }
                              disabled={!slot.available}
                              aria-label={`${
                                slot.available ? "Select" : "Unavailable"
                              } slot at ${slot.time} on ${day.dayName}, ${day.date}`}
                              className={cn(
                                "px-3 py-1.5 text-xs sm:text-sm rounded-lg border transition-colors tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40",
                                isSelected
                                  ? "bg-primary border-primary text-primary-foreground font-semibold"
                                  : slot.available
                                    ? "bg-card border-border hover:border-primary hover:bg-primary-soft/50 text-foreground cursor-pointer"
                                    : "bg-muted/70 border-border/60 text-muted-foreground cursor-not-allowed opacity-55 line-through"
                              )}
                            >
                              {slot.time}
                            </motion.button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))
              )}
            </motion.div>

            {/* Bottom Action Bar */}
            <div className="border-t border-border p-5 sm:p-6">
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTimeSlot(null);
                    onCancel?.();
                  }}
                  className="flex-1 bg-muted text-muted-foreground py-2.5 rounded-xl text-sm font-medium hover:bg-muted/80 transition-colors"
                >
                  Reset
                </button>
                <button
                  type="button"
                  disabled={
                    !weekSchedule.some(
                      (d) =>
                        d.hasAvailability && d.slots.some((s) => s.available)
                    )
                  }
                  onClick={handleNextOrConfirm}
                  className="flex-1 bg-primary text-primary-foreground py-2.5 rounded-xl text-sm font-semibold hover:bg-primary-hover transition-colors disabled:opacity-45"
                >
                  Next
                </button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="confirmation-panel"
            initial={shouldAnimate ? { opacity: 0, y: 18 } : undefined}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldAnimate ? { opacity: 0, y: 18 } : undefined}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleBackToMain}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to slots
              </button>
              <h3 className="text-base sm:text-lg font-semibold text-foreground">
                Confirm Appointment
              </h3>
              <span className="w-16" aria-hidden="true" />
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 bg-muted/60 rounded-xl border border-border">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h4 className="font-semibold text-sm text-foreground truncate">
                    {coach.name}
                  </h4>
                  <p className="text-xs text-muted-foreground truncate">
                    {coach.title}
                  </p>
                </div>
              </div>
              {coach.priceLabel && (
                <span className="text-sm font-bold text-primary tabular-nums shrink-0">
                  {coach.priceLabel}
                </span>
              )}
            </div>

            {selectedTimeSlot && (
              <div className="space-y-3">
                <div className="bg-primary-soft/60 border border-primary/20 rounded-xl p-4 text-center">
                  <p className="text-[11px] font-semibold text-primary uppercase tracking-wider">
                    Selected Slot
                  </p>
                  <p className="mt-1 text-base sm:text-lg font-semibold text-foreground">
                    {selectedTimeSlot.day.dayName}, {selectedTimeSlot.day.date}
                  </p>
                  <p className="text-xl font-bold text-primary tabular-nums">
                    {selectedTimeSlot.slot.time}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 rounded-xl border border-border bg-background/60 p-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">Branch</span>
                    <p className="font-semibold text-foreground truncate">
                      {selectedLocation}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Duration</span>
                    <p className="font-semibold text-foreground">
                      {coach.durationLabel || "30 min"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Consultation Fee</span>
                    <p className="font-semibold text-foreground">{priceDisplay}</p>
                  </div>
                </div>
              </div>
            )}

            {confirmationExtraContent}

            {confirmError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                {confirmError}
              </div>
            )}

            <motion.button
              type="button"
              disabled={confirmDisabled || isSubmitting}
              whileHover={shouldAnimate && !isSubmitting ? { scale: 1.01 } : undefined}
              whileTap={shouldAnimate && !isSubmitting ? { scale: 0.99 } : undefined}
              onClick={handleConfirmClick}
              className="w-full relative overflow-hidden py-3 rounded-xl font-semibold text-sm bg-primary hover:bg-primary-hover text-primary-foreground transition-colors disabled:opacity-50 cursor-pointer group"
            >
              <span className="relative z-10 flex items-center justify-center gap-2">
                {isSubmitting ? "Confirming Booking..." : "CONFIRM BOOKING"}
                <Check className="h-4 w-4" />
              </span>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out" />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
