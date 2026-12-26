"use client";

import { formatPaise } from "@/lib/money";
import type { HistoryBillsTotals } from "@/types/history";

interface TotalsCardProps {
  totals: HistoryBillsTotals;
}

/**
 * Summary totals card for phone viewports.
 * Values come strictly from admin_history_bills_totals (never summed in the browser).
 */
export function TotalsCard({ totals }: TotalsCardProps) {
  return (
    <section
      aria-label="Matching bills totals"
      className="rounded-lg border border-outline-admin bg-surface-card p-4 shadow-sm"
    >
      <div className="mb-3 flex items-baseline justify-between gap-2 border-b border-outline-subtle pb-2">
        <h2 className="text-title-md font-bold text-on-surface">
          Totals
        </h2>
        <span className="text-label-sm font-semibold tabular-nums text-on-surface-variant">
          {totals.bills_count} {totals.bills_count === 1 ? "bill" : "bills"}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-body-sm">
        <div>
          <dt className="text-label-sm text-on-surface-variant">Bills total</dt>
          <dd className="text-title-md font-bold tabular-nums text-on-surface">
            {formatPaise(totals.bills_total_paise)}
          </dd>
        </div>
        <div>
          <dt className="text-label-sm text-on-surface-variant">Paid total</dt>
          <dd className="text-title-md font-bold tabular-nums text-on-success-container">
            {formatPaise(totals.paid_total_paise)}
          </dd>
        </div>
        <div>
          <dt className="text-label-sm text-on-surface-variant">Cash total</dt>
          <dd className="font-semibold tabular-nums text-on-surface">
            {formatPaise(totals.cash_total_paise)}
          </dd>
        </div>
        <div>
          <dt className="text-label-sm text-on-surface-variant">UPI total</dt>
          <dd className="font-semibold tabular-nums text-on-surface">
            {formatPaise(totals.upi_total_paise)}
          </dd>
        </div>
        <div className="col-span-2 flex items-center justify-between border-t border-outline-subtle pt-2">
          <dt className="text-label-md font-semibold text-on-surface-variant">
            Unpaid total
          </dt>
          <dd className="text-title-md font-bold tabular-nums text-on-error-container">
            {formatPaise(totals.unpaid_total_paise)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
