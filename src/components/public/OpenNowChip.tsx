"use client";

import { useEffect, useState } from "react";
import type { RestaurantTimings } from "@/types/database";
import { getOpenNowStatus, hasAnyTimings, type OpenNowStatus } from "@/lib/timezone";

interface OpenNowChipProps {
  timings: RestaurantTimings;
}

/**
 * Computes the Open now / Closed chip in Asia/Kolkata strictly after hydration
 * so cached HTML never shows a stale status. Reserves height to prevent CLS.
 */
export function OpenNowChip({ timings }: OpenNowChipProps) {
  const [status, setStatus] = useState<OpenNowStatus | null>(null);
  const configured = hasAnyTimings(timings);

  useEffect(() => {
    if (!configured) return;

    const update = () => {
      setStatus(getOpenNowStatus(timings));
    };

    const raf = window.requestAnimationFrame(update);
    const interval = window.setInterval(update, 60_000);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(interval);
    };
  }, [timings, configured]);

  if (!configured) return null;

  return (
    <div className="min-h-[30px] flex items-center">
      {status ? (
        <span
          className={
            status.isOpen
              ? "inline-flex items-center gap-2 rounded-full bg-[#DCFCE7] px-3.5 py-1 text-[13px] font-semibold leading-[18px] text-[#166534] md:text-[14px] md:font-medium md:leading-[20px]"
              : "inline-flex items-center gap-2 rounded-full bg-[#FEE2E2] px-3.5 py-1 text-[13px] font-semibold leading-[18px] text-[#991B1B] md:text-[14px] md:font-medium md:leading-[20px]"
          }
        >
          <span
            aria-hidden="true"
            className={
              status.isOpen
                ? "h-2 w-2 shrink-0 rounded-full bg-[#16A34A]"
                : "h-2 w-2 shrink-0 rounded-full bg-[#DC2626]"
            }
          />
          <span>{status.label}</span>
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex h-[28px] w-44 rounded-full bg-black/10"
        />
      )}
    </div>
  );
}
