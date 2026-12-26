"use client";

import { addDays, startOfMonth } from "@/lib/timezone";
import { cn } from "@/lib/utils";

interface DatePresetsProps {
  from: string;
  to: string;
  businessToday: string;
  onChange: (from: string, to: string) => void;
}

type PresetId = "today" | "yesterday" | "last7" | "month" | "custom";

export function DatePresets({
  from,
  to,
  businessToday,
  onChange,
}: DatePresetsProps) {
  const yesterday = addDays(businessToday, -1);
  const last7From = addDays(businessToday, -6);
  const monthFrom = startOfMonth(businessToday);

  let activePreset: PresetId = "custom";
  if (from === businessToday && to === businessToday) {
    activePreset = "today";
  } else if (from === yesterday && to === yesterday) {
    activePreset = "yesterday";
  } else if (from === last7From && to === businessToday) {
    activePreset = "last7";
  } else if (from === monthFrom && to === businessToday) {
    activePreset = "month";
  }

  const presets: ReadonlyArray<{
    id: Exclude<PresetId, "custom">;
    label: string;
    from: string;
    to: string;
  }> = [
    { id: "today", label: "Today", from: businessToday, to: businessToday },
    { id: "yesterday", label: "Yesterday", from: yesterday, to: yesterday },
    { id: "last7", label: "Last 7 days", from: last7From, to: businessToday },
    { id: "month", label: "This month", from: monthFrom, to: businessToday },
  ];

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap gap-2">
        {presets.map((preset) => {
          const isActive = activePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.from, preset.to)}
              className={cn(
                "min-h-[40px] cursor-pointer rounded-full border px-3.5 text-label-sm font-semibold transition-colors",
                isActive
                  ? "border-charcoal bg-charcoal text-on-charcoal"
                  : "border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container"
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-label-sm font-medium text-on-surface-variant">
            From
          </span>
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => {
              const nextFrom = e.target.value;
              if (nextFrom) {
                onChange(nextFrom, nextFrom > to ? nextFrom : to);
              }
            }}
            className="min-h-[44px] w-full rounded-md border border-outline-admin bg-surface-card px-3 text-body-sm text-on-surface focus:border-primary focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-label-sm font-medium text-on-surface-variant">
            To
          </span>
          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => {
              const nextTo = e.target.value;
              if (nextTo) {
                onChange(nextTo < from ? nextTo : from, nextTo);
              }
            }}
            className="min-h-[44px] w-full rounded-md border border-outline-admin bg-surface-card px-3 text-body-sm text-on-surface focus:border-primary focus:outline-none"
          />
        </label>
      </div>
    </div>
  );
}
