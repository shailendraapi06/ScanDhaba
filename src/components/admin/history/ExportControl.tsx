"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  Download,
  FileSpreadsheet,
  Loader2,
} from "lucide-react";
import { addDays } from "@/lib/timezone";
import { validateExportDateRange } from "@/lib/export/exportParams";
import { precheckExport } from "@/app/admin/(panel)/history/actions";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import type { HistoryQueryState, HistoryTableOption } from "@/types/history";

type DateChoice = "today" | "yesterday" | "single" | "range";

interface ExportControlProps {
  query: HistoryQueryState;
  businessToday: string;
  tables: HistoryTableOption[];
}

function detectChoice(from: string, to: string, today: string): DateChoice {
  const yesterday = addDays(today, -1);
  if (from === today && to === today) return "today";
  if (from === yesterday && to === yesterday) return "yesterday";
  if (from === to) return "single";
  return "range";
}

function triggerRelativeDownload(path: string) {
  const anchor = document.createElement("a");
  anchor.href = path;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function ExportControl({
  query,
  businessToday,
  tables,
}: ExportControlProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [choice, setChoice] = useState<DateChoice>(() =>
    detectChoice(query.from, query.to, businessToday)
  );
  const [from, setFrom] = useState(query.from);
  const [to, setTo] = useState(query.to);
  const [busy, setBusy] = useState<"bills" | "daily" | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const yesterday = useMemo(() => addDays(businessToday, -1), [businessToday]);

  // On the Orders tab, query.status is an order status (not a bill session status),
  // so Bills CSV resets session status/payment/method to "all" while keeping table.
  const billsStatus = query.tab === "bills" ? query.status : "all";
  const billsPayment = query.tab === "bills" ? query.payment : "all";
  const billsMethod = query.tab === "bills" ? query.method : "all";
  const billsTable = query.table || "";

  const activeFilterChips = useMemo(() => {
    const chips: string[] = [];
    if (billsStatus !== "all") {
      chips.push(billsStatus === "open" ? "Open bills" : "Closed bills");
    }
    if (billsPayment !== "all") {
      chips.push(billsPayment === "paid" ? "Paid" : "Unpaid");
    }
    if (billsMethod !== "all") {
      chips.push(billsMethod === "cash" ? "Cash" : "UPI");
    }
    if (billsTable) {
      const tableLabel =
        tables.find((t) => t.id === billsTable)?.label ?? "Selected table";
      chips.push(tableLabel);
    }
    return chips;
  }, [billsStatus, billsPayment, billsMethod, billsTable, tables]);

  const rangeValidation = useMemo(
    () => validateExportDateRange(from, to),
    [from, to]
  );

  // Close desktop popover on outside click or Escape.
  useEffect(() => {
    if (!open || !isDesktop) return;

    function handleMouseDown(event: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isDesktop]);

  function handleToggleOpen() {
    if (open) {
      setOpen(false);
      return;
    }
    const desktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1024px)").matches;
    setIsDesktop(desktop);
    setFrom(query.from);
    setTo(query.to);
    setChoice(detectChoice(query.from, query.to, businessToday));
    setFeedbackError(null);
    setOpen(true);
  }

  function handleSelectChoice(next: DateChoice) {
    setChoice(next);
    setFeedbackError(null);
    if (next === "today") {
      setFrom(businessToday);
      setTo(businessToday);
    } else if (next === "yesterday") {
      setFrom(yesterday);
      setTo(yesterday);
    } else if (next === "single") {
      setTo(from);
    }
  }

  async function handleBillsDownload() {
    if (!rangeValidation.ok) {
      setFeedbackError(rangeValidation.message);
      return;
    }

    setBusy("bills");
    setFeedbackError(null);

    try {
      const result = await precheckExport({
        from: rangeValidation.data.from,
        to: rangeValidation.data.to,
        status: billsStatus,
        payment: billsPayment,
        method: billsMethod,
        table: billsTable,
      });

      if (!result.ok) {
        if (result.status === 401) {
          showToast(result.message, "error");
          setOpen(false);
          router.push("/admin/login");
          return;
        }
        setFeedbackError(result.message);
        showToast(result.message, "error");
        return;
      }

      if (result.billsCount === 0) {
        const msg = "No bills found for this selection.";
        setFeedbackError(msg);
        showToast(msg, "error");
        return;
      }

      const params = new URLSearchParams({
        from: rangeValidation.data.from,
        to: rangeValidation.data.to,
      });
      if (billsStatus !== "all") params.set("status", billsStatus);
      if (billsPayment !== "all") params.set("payment", billsPayment);
      if (billsMethod !== "all") params.set("method", billsMethod);
      if (billsTable) params.set("table", billsTable);

      showToast("Preparing your file...");
      setOpen(false);
      triggerRelativeDownload(`/api/admin/export/bills?${params.toString()}`);
    } catch {
      const msg = "Could not start the export right now. Please try again.";
      setFeedbackError(msg);
      showToast(msg, "error");
    } finally {
      setBusy(null);
    }
  }

  function handleDailyDownload() {
    if (!rangeValidation.ok) {
      setFeedbackError(rangeValidation.message);
      return;
    }

    setBusy("daily");
    setFeedbackError(null);

    const params = new URLSearchParams({
      from: rangeValidation.data.from,
      to: rangeValidation.data.to,
    });

    showToast("Preparing your file...");
    setOpen(false);
    triggerRelativeDownload(`/api/admin/export/daily?${params.toString()}`);
    setBusy(null);
  }

  const menuContent = (
    <div className="flex flex-col gap-4">
      {/* Date range presets */}
      <div className="flex flex-col gap-2">
        <span className="inline-flex items-center gap-1.5 text-label-md font-semibold text-on-surface">
          <CalendarDays className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          <span>Date range</span>
        </span>

        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: "today", label: "Today" },
              { id: "yesterday", label: "Yesterday" },
              { id: "single", label: "Pick a date" },
              { id: "range", label: "Custom range" },
            ] as const
          ).map((item) => {
            const active = choice === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectChoice(item.id)}
                className={cn(
                  "min-h-[44px] cursor-pointer rounded-md border px-3 text-label-md font-semibold transition-colors",
                  active
                    ? "border-charcoal bg-charcoal text-on-charcoal"
                    : "border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container"
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {choice === "single" ? (
          <label className="mt-1 flex flex-col gap-1 text-body-sm font-medium text-on-surface-variant">
            <span>Date</span>
            <input
              type="date"
              value={from}
              onChange={(event) => {
                const value = event.target.value;
                setFrom(value);
                setTo(value);
                setFeedbackError(null);
              }}
              className="min-h-[48px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </label>
        ) : null}

        {choice === "range" ? (
          <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-body-sm font-medium text-on-surface-variant">
              <span>From</span>
              <input
                type="date"
                value={from}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setFeedbackError(null);
                }}
                className="min-h-[48px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </label>
            <label className="flex flex-col gap-1 text-body-sm font-medium text-on-surface-variant">
              <span>To</span>
              <input
                type="date"
                value={to}
                onChange={(event) => {
                  setTo(event.target.value);
                  setFeedbackError(null);
                }}
                className="min-h-[48px] rounded-md border border-outline-admin bg-surface-card px-3 text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </label>
          </div>
        ) : null}

        {rangeValidation.ok ? (
          <p className="text-body-sm text-on-surface-variant">
            {from === to ? from : `${from} to ${to}`}
          </p>
        ) : (
          <p
            role="alert"
            className="inline-flex items-start gap-1.5 rounded-md bg-error/10 px-3 py-2 text-body-sm font-medium text-error"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{rangeValidation.message}</span>
          </p>
        )}
      </div>

      {/* Feedback error from precheck */}
      {feedbackError && rangeValidation.ok ? (
        <p
          role="alert"
          className="inline-flex items-start gap-1.5 rounded-md bg-error/10 px-3 py-2 text-body-sm font-medium text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedbackError}</span>
        </p>
      ) : null}

      {/* Actions */}
      <div className="flex flex-col gap-2.5 border-t border-outline-variant pt-3">
        <div className="flex flex-col gap-1.5 rounded-md border border-outline-variant bg-surface-container/40 p-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-label-md font-semibold text-on-surface">
                Bills CSV
              </p>
              <p className="text-body-sm text-on-surface-variant">
                {query.tab === "orders"
                  ? billsTable
                    ? "Exports bills (uses current table filter)"
                    : "Exports bills for this date range"
                  : "Uses your current filters"}
              </p>
            </div>
          </div>

          {activeFilterChips.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {activeFilterChips.map((chip) => (
                <span
                  key={chip}
                  className="rounded-sm bg-surface-card px-2 py-0.5 text-label-sm font-medium text-on-surface border border-outline-variant"
                >
                  {chip}
                </span>
              ))}
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleBillsDownload}
            disabled={!rangeValidation.ok || busy !== null}
            className="mt-1 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 text-label-md font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "bills" ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>Download Bills CSV</span>
          </button>
        </div>

        <div className="flex flex-col gap-1.5 rounded-md border border-outline-variant bg-surface-container/40 p-3">
          <div>
            <p className="text-label-md font-semibold text-on-surface">
              Daily summary CSV
            </p>
            <p className="text-body-sm text-on-surface-variant">
              All bills in the date range, filters are not applied
            </p>
          </div>

          <button
            type="button"
            onClick={handleDailyDownload}
            disabled={!rangeValidation.ok || busy !== null}
            className="mt-1 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "daily" ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>Download Daily summary CSV</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md bg-charcoal px-4 text-label-md font-semibold text-on-charcoal transition-opacity hover:opacity-90"
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Export</span>
      </button>

      {/* Desktop popover */}
      {open && isDesktop ? (
        <div
          role="dialog"
          aria-label="Export CSV reports"
          className="absolute right-0 top-[calc(100%+8px)] z-30 w-[360px] rounded-lg border border-outline-admin bg-surface-card p-4 shadow-xl"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-outline-variant pb-2">
            <div>
              <h2 className="text-title-md font-bold text-on-surface">
                Export CSV
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                Download bills or daily totals for Excel &amp; Sheets.
              </p>
            </div>
          </div>
          {menuContent}
        </div>
      ) : null}

      {/* Phone bottom sheet */}
      <ResponsiveSheet
        open={open && !isDesktop}
        onClose={() => setOpen(false)}
        title="Export CSV"
        description="Download bills or daily totals for Excel & Sheets."
      >
        {menuContent}
      </ResponsiveSheet>
    </div>
  );
}
