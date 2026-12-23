"use client";

import { cn } from "@/lib/utils";

interface ConnectionDotProps {
  live: boolean;
}

export function ConnectionDot({ live }: ConnectionDotProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-label-sm font-semibold",
        live
          ? "bg-success-container/70 text-on-success-container"
          : "bg-warning-container text-on-warning-container"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-2 w-2 rounded-full",
          live ? "bg-success" : "bg-warning animate-pulse motion-reduce:animate-none"
        )}
      />
      <span>{live ? "Live" : "Reconnecting..."}</span>
    </span>
  );
}
