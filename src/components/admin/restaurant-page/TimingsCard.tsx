"use client";

import { Copy, RotateCcw } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { WEEKDAYS } from "@/lib/validation/restaurantPage";
import type { WeekdayKey } from "@/types/database";

export interface DayTimingFormRow {
  closed: boolean;
  open: string;
  close: string;
}

export type TimingsFormState = Record<WeekdayKey, DayTimingFormRow>;

interface TimingsCardProps {
  hasTimings: boolean;
  timings: TimingsFormState;
  disabled?: boolean;
  error?: string;
  onEnableTimings: () => void;
  onClearTimings: () => void;
  onUpdateDay: (day: WeekdayKey, patch: Partial<DayTimingFormRow>) => void;
  onCopyFirstDayToAll: () => void;
}

export function TimingsCard({
  hasTimings,
  timings,
  disabled = false,
  error,
  onEnableTimings,
  onClearTimings,
  onUpdateDay,
  onCopyFirstDayToAll,
}: TimingsCardProps) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-headline-md font-bold text-on-surface">
            Opening Timings
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            24-hour times in IST. Leave cleared if timings are not set yet.
          </p>
        </div>

        {hasTimings ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCopyFirstDayToAll}
              disabled={disabled}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border border-outline-admin bg-surface-card px-3 text-label-sm font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy to all days</span>
            </button>
            <button
              type="button"
              onClick={onClearTimings}
              disabled={disabled}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border border-outline-variant bg-surface-admin px-3 text-label-sm font-semibold text-on-surface-variant hover:bg-surface-container disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onEnableTimings}
            disabled={disabled}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
          >
            Set opening timings
          </button>
        )}
      </div>

      {hasTimings ? (
        <div className="flex flex-col divide-y divide-outline-variant">
          {WEEKDAYS.map(({ key, label }) => {
            const row = timings[key];
            const closesAfterMidnight =
              !row.closed &&
              row.open.length === 5 &&
              row.close.length === 5 &&
              row.close < row.open;
            const sameTimeError =
              !row.closed &&
              row.open.length === 5 &&
              row.close.length === 5 &&
              row.open === row.close;

            return (
              <div
                key={key}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center justify-between gap-4 sm:w-48">
                  <span className="text-body-md font-medium text-on-surface">
                    {label}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-label-sm text-on-surface-variant">
                      Closed
                    </span>
                    <Switch
                      id={`closed-${key}`}
                      aria-label={`${label} closed`}
                      checked={row.closed}
                      onCheckedChange={(checked) =>
                        onUpdateDay(key, { closed: checked })
                      }
                      disabled={disabled}
                    />
                  </div>
                </div>

                {row.closed ? (
                  <span className="text-body-sm font-medium text-on-surface-variant sm:text-right">
                    Closed all day
                  </span>
                ) : (
                  <div className="flex flex-col gap-1 sm:items-end">
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        aria-label={`${label} opening time`}
                        value={row.open}
                        onChange={(e) =>
                          onUpdateDay(key, { open: e.target.value })
                        }
                        disabled={disabled}
                        className="min-h-[48px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-sm tabular-nums text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                      />
                      <span className="text-body-sm text-on-surface-variant">
                        to
                      </span>
                      <input
                        type="time"
                        aria-label={`${label} closing time`}
                        value={row.close}
                        onChange={(e) =>
                          onUpdateDay(key, { close: e.target.value })
                        }
                        disabled={disabled}
                        className="min-h-[48px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-sm tabular-nums text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                      />
                    </div>

                    {sameTimeError ? (
                      <span className="text-label-sm font-medium text-error">
                        Open and close times cannot be the same.
                      </span>
                    ) : closesAfterMidnight ? (
                      <span className="text-label-sm font-medium text-primary-text">
                        Closes after midnight
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-body-sm font-medium text-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
