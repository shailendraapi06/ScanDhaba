"use client";

import { useEffect, useState } from "react";
import type { RestaurantTimings, WeekdayKey } from "@/types/database";
import {
  formatTime12h,
  getCurrentIstTime,
  isOpenTiming,
  WEEKDAY_LABELS,
  WEEKDAY_ORDER,
} from "@/lib/timezone";

interface TimingsListProps {
  timings: RestaurantTimings;
}

/**
 * Renders the 7-day timings list inside the dark Location section.
 * Highlights today's row in Asia/Kolkata after hydration so cached HTML never freezes a stale day.
 */
export function TimingsList({ timings }: TimingsListProps) {
  const [todayKey, setTodayKey] = useState<WeekdayKey | null>(null);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setTodayKey(getCurrentIstTime().weekday);
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-[22px] font-bold leading-[28px] tracking-[-0.01em] text-[#FAFAF9]">
        Opening hours
      </h3>
      <ul className="flex flex-col gap-1">
        {WEEKDAY_ORDER.map((day) => {
          const entry = timings[day];
          const isToday = todayKey === day;
          const isClosed = !entry || ("closed" in entry && entry.closed);
          const isOpen = isOpenTiming(entry);

          return (
            <li
              key={day}
              className={
                isToday
                  ? "flex items-center justify-between gap-4 rounded-[12px] border border-[#F97316] bg-[#2B3646] px-4 py-2.5"
                  : "flex items-center justify-between gap-4 rounded-[12px] px-4 py-2.5"
              }
            >
              <span
                className={
                  isToday
                    ? "text-[15px] font-semibold leading-[20px] text-[#FB923C]"
                    : "text-[16px] font-normal leading-[24px] text-[#D1D5DB]"
                }
              >
                {WEEKDAY_LABELS[day]}
                {isToday ? " (Today)" : ""}
              </span>

              {isOpen ? (
                <span
                  className={
                    isToday
                      ? "text-[14px] font-semibold leading-[20px] tabular-nums text-[#FB923C]"
                      : "text-[14px] font-medium leading-[20px] tabular-nums text-[#FAFAF9]"
                  }
                >
                  {formatTime12h(entry.open)} – {formatTime12h(entry.close)}
                </span>
              ) : isClosed ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-[#FEE2E2] px-3 py-0.5 text-[13px] font-semibold leading-[18px] text-[#991B1B]">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-[#DC2626]"
                  />
                  <span>Closed</span>
                </span>
              ) : (
                <span className="text-[14px] font-medium text-[#D1D5DB]">—</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
