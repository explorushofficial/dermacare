"use client";

import { RouteErrorFallback } from "@/components/ui/RouteErrorFallback";

export default function PortalError({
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
      homeHref="/portal"
      homeLabel="Back to Patient Portal"
      title="Unable to load patient portal"
    />
  );
}
