"use client";

import { RouteErrorFallback } from "@/components/ui/RouteErrorFallback";

export default function ClinicError({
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
      homeHref="/clinic/dashboard"
      homeLabel="Back to Clinic Dashboard"
      title="Unable to load clinic workspace"
    />
  );
}
