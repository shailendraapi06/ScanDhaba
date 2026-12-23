"use client";

import { Clock, IndianRupee, UtensilsCrossed } from "lucide-react";
import { formatPaise } from "@/lib/money";
import type { OrdersBoardSummary } from "@/types/adminOrders";

interface SummaryStripProps {
  summary: OrdersBoardSummary;
}

export function SummaryStrip({ summary }: SummaryStripProps) {
  return (
    <section
      aria-label="Today summary"
      className="grid grid-cols-3 gap-2 sm:gap-4"
    >
      <div className="flex items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-card p-3 shadow-sm sm:p-5">
        <div className="min-w-0">
          <p className="truncate text-label-sm font-medium text-on-surface-variant sm:text-body-md">
            <span className="sm:hidden">Active</span>
            <span className="hidden sm:inline">Active Tables</span>
          </p>
          <p className="text-headline-md font-bold tabular-nums text-on-surface sm:text-display-lg">
            {summary.activeTables}
          </p>
        </div>
        <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-md bg-primary-container text-on-primary-container-admin sm:flex">
          <UtensilsCrossed className="h-6 w-6" aria-hidden="true" />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-card p-3 shadow-sm sm:p-5">
        <div className="min-w-0">
          <p className="truncate text-label-sm font-medium text-on-surface-variant sm:text-body-md">
            <span className="sm:hidden">Unpaid</span>
            <span className="hidden sm:inline">Unpaid Amount</span>
          </p>
          <p className="truncate text-headline-md font-bold tabular-nums text-on-warning-container sm:text-display-lg">
            {formatPaise(summary.unpaidAmountPaise)}
          </p>
        </div>
        <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-md bg-warning-container text-on-warning-container sm:flex">
          <Clock className="h-6 w-6" aria-hidden="true" />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-card p-3 shadow-sm sm:p-5">
        <div className="min-w-0">
          <p className="truncate text-label-sm font-medium text-on-surface-variant sm:text-body-md">
            <span className="sm:hidden">Today</span>
            <span className="hidden sm:inline">Today&apos;s Total</span>
          </p>
          <p className="truncate text-headline-md font-bold tabular-nums text-on-surface sm:text-display-lg">
            {formatPaise(summary.todayTotalPaise)}
          </p>
        </div>
        <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-md bg-success-container text-on-success-container sm:flex">
          <IndianRupee className="h-6 w-6" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
