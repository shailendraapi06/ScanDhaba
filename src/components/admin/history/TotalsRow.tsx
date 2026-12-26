"use client";

import { formatPaise } from "@/lib/money";
import type { HistoryBillsTotals } from "@/types/history";

interface TotalsRowProps {
  totals: HistoryBillsTotals;
}

/**
 * Sticky bottom totals row for the desktop Bills table.
 * Values come strictly from admin_history_bills_totals (never summed in the browser).
 */
export function TotalsRow({ totals }: TotalsRowProps) {
  return (
    <tfoot className="sticky bottom-0 z-10 border-t-2 border-outline-admin bg-surface-container text-body-sm font-bold text-on-surface shadow-[0_-2px_6px_rgba(31,41,55,0.06)]">
      <tr>
        <td colSpan={4} className="px-4 py-3 text-left whitespace-nowrap">
          TOTALS ({totals.bills_count} {totals.bills_count === 1 ? "bill" : "bills"})
        </td>
        <td className="px-3 py-3 text-right text-label-sm font-medium text-on-surface-variant whitespace-nowrap">
          Paid: {formatPaise(totals.paid_total_paise)}
        </td>
        <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
          {formatPaise(totals.bills_total_paise)}
        </td>
        <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
          {formatPaise(totals.cash_total_paise)}
        </td>
        <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
          {formatPaise(totals.upi_total_paise)}
        </td>
        <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
          {formatPaise(totals.unpaid_total_paise)}
        </td>
        <td colSpan={2} className="px-4 py-3" />
      </tr>
    </tfoot>
  );
}
