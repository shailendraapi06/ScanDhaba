"use client";

import { useState } from "react";
import { Calendar, SlidersHorizontal, X } from "lucide-react";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { DatePresets } from "@/components/admin/history/DatePresets";
import { cn } from "@/lib/utils";
import type {
  HistoryMethodFilter,
  HistoryPaymentFilter,
  HistoryQueryState,
  HistoryTableOption,
} from "@/types/history";

interface FilterBarProps {
  query: HistoryQueryState;
  businessToday: string;
  tables: HistoryTableOption[];
  onApply: (next: Omit<HistoryQueryState, "page">) => void;
  onClear: () => void;
}

const SESSION_STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
] as const;

const ORDER_STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "pending_approval", label: "Pending approval" },
  { value: "new", label: "New" },
  { value: "preparing", label: "Preparing" },
  { value: "served", label: "Served" },
  { value: "cancelled", label: "Cancelled" },
] as const;

const PAYMENT_OPTIONS: ReadonlyArray<{
  value: HistoryPaymentFilter;
  label: string;
}> = [
  { value: "all", label: "All payments" },
  { value: "paid", label: "Paid" },
  { value: "unpaid", label: "Unpaid" },
];

const METHOD_OPTIONS: ReadonlyArray<{
  value: HistoryMethodFilter;
  label: string;
}> = [
  { value: "all", label: "All methods" },
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
];

function countActiveExtraFilters(query: HistoryQueryState): number {
  let count = 0;
  if (query.status !== "all") count += 1;
  if (query.tab === "bills" && query.payment !== "all") count += 1;
  if (query.tab === "bills" && query.method !== "all") count += 1;
  if (query.table) count += 1;
  return count;
}

export function FilterBar({
  query,
  businessToday,
  tables,
  onApply,
  onClear,
}: FilterBarProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState<Omit<HistoryQueryState, "page">>(() => ({
    tab: query.tab,
    from: query.from,
    to: query.to,
    status: query.status,
    payment: query.payment,
    method: query.method,
    table: query.table,
  }));

  const isBills = query.tab === "bills";
  const statusOptions = isBills ? SESSION_STATUS_OPTIONS : ORDER_STATUS_OPTIONS;
  const activeExtras = countActiveExtraFilters(query);
  const isCustomDate =
    query.from !== businessToday || query.to !== businessToday;

  function openMobileSheet() {
    setDraft({
      tab: query.tab,
      from: query.from,
      to: query.to,
      status: query.status,
      payment: query.payment,
      method: query.method,
      table: query.table,
    });
    setSheetOpen(true);
  }

  function applyPartial(patch: Partial<Omit<HistoryQueryState, "page">>) {
    onApply({
      tab: query.tab,
      from: query.from,
      to: query.to,
      status: query.status,
      payment: query.payment,
      method: query.method,
      table: query.table,
      ...patch,
    });
  }

  return (
    <>
      {/* Phone Filter Trigger Bar */}
      <div className="flex items-center gap-2 lg:hidden">
        <button
          type="button"
          onClick={openMobileSheet}
          className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-between gap-2 rounded-md border border-outline-admin bg-surface-card px-3.5 text-label-md font-semibold text-on-surface shadow-sm"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
            <span className="truncate tabular-nums">
              {query.from === query.to
                ? query.from
                : `${query.from} → ${query.to}`}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-0.5 text-label-sm font-semibold text-on-surface">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filters{activeExtras > 0 ? ` (${activeExtras})` : ""}</span>
          </span>
        </button>

        {activeExtras > 0 || isCustomDate ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear filters"
            className="inline-flex min-h-[48px] min-w-[48px] shrink-0 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-on-surface-variant hover:bg-surface-container"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Desktop Inline Filter Bar */}
      <section
        aria-label="History filters"
        className="hidden flex-col gap-3 rounded-lg border border-outline-variant bg-surface-card p-4 shadow-sm lg:flex"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-[340px] flex-1">
            <DatePresets
              from={query.from}
              to={query.to}
              businessToday={businessToday}
              onChange={(from, to) => applyPartial({ from, to })}
            />
          </div>

          <div
            className={cn(
              "grid gap-2.5",
              isBills ? "grid-cols-4" : "grid-cols-2"
            )}
          >
            <label className="flex flex-col gap-1">
              <span className="text-label-sm font-medium text-on-surface-variant">
                Status
              </span>
              <select
                value={query.status}
                onChange={(e) =>
                  applyPartial({
                    status: e.target.value as HistoryQueryState["status"],
                  })
                }
                className="min-h-[44px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-sm text-on-surface focus:border-primary focus:outline-none"
              >
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {isBills ? (
              <>
                <label className="flex flex-col gap-1">
                  <span className="text-label-sm font-medium text-on-surface-variant">
                    Payment
                  </span>
                  <select
                    value={query.payment}
                    onChange={(e) =>
                      applyPartial({
                        payment: e.target.value as HistoryPaymentFilter,
                      })
                    }
                    className="min-h-[44px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-sm text-on-surface focus:border-primary focus:outline-none"
                  >
                    {PAYMENT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-label-sm font-medium text-on-surface-variant">
                    Method
                  </span>
                  <select
                    value={query.method}
                    onChange={(e) =>
                      applyPartial({
                        method: e.target.value as HistoryMethodFilter,
                      })
                    }
                    className="min-h-[44px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-sm text-on-surface focus:border-primary focus:outline-none"
                  >
                    {METHOD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : null}

            <label className="flex flex-col gap-1">
              <span className="text-label-sm font-medium text-on-surface-variant">
                Table
              </span>
              <select
                value={query.table}
                onChange={(e) => applyPartial({ table: e.target.value })}
                className="min-h-[44px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-sm text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="">All tables</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {activeExtras > 0 || isCustomDate ? (
          <div className="flex justify-end border-t border-outline-subtle pt-2">
            <button
              type="button"
              onClick={onClear}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md px-3 text-label-sm font-semibold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Clear filters</span>
            </button>
          </div>
        ) : null}
      </section>

      {/* Mobile Bottom Sheet Filters */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Filter History"
        description="Choose date range and filters, then tap Apply."
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSheetOpen(false);
                onClear();
              }}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-label-md font-semibold text-on-surface hover:bg-surface-container"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => {
                setSheetOpen(false);
                onApply(draft);
              }}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md bg-charcoal text-label-md font-semibold text-on-charcoal hover:opacity-90"
            >
              Apply
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <DatePresets
            from={draft.from}
            to={draft.to}
            businessToday={businessToday}
            onChange={(from, to) => setDraft((prev) => ({ ...prev, from, to }))}
          />

          <label className="flex flex-col gap-1">
            <span className="text-label-sm font-medium text-on-surface-variant">
              Status
            </span>
            <select
              value={draft.status}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  status: e.target.value as HistoryQueryState["status"],
                }))
              }
              className="min-h-[48px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-md text-on-surface"
            >
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {draft.tab === "bills" ? (
            <>
              <label className="flex flex-col gap-1">
                <span className="text-label-sm font-medium text-on-surface-variant">
                  Payment
                </span>
                <select
                  value={draft.payment}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      payment: e.target.value as HistoryPaymentFilter,
                    }))
                  }
                  className="min-h-[48px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-md text-on-surface"
                >
                  {PAYMENT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-label-sm font-medium text-on-surface-variant">
                  Method
                </span>
                <select
                  value={draft.method}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      method: e.target.value as HistoryMethodFilter,
                    }))
                  }
                  className="min-h-[48px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-md text-on-surface"
                >
                  {METHOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : null}

          <label className="flex flex-col gap-1">
            <span className="text-label-sm font-medium text-on-surface-variant">
              Table
            </span>
            <select
              value={draft.table}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, table: e.target.value }))
              }
              className="min-h-[48px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-md text-on-surface"
            >
              <option value="">All tables</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </ResponsiveSheet>
    </>
  );
}
