"use client";

import { RouteErrorFallback } from "@/components/ui/RouteErrorFallback";

export default function DoctorError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorFallback
      error={error}
      reset={reset}
      homeHref="/doctor/appointments"
      homeLabel="Back to Doctor Schedule"
      title="Unable to load doctor scheduling panel"
    />
  );
}
