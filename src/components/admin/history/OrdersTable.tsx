"use client";

import { ChevronRight } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatBillDateTimeIst } from "@/lib/timezone";
import { StatusChip } from "@/components/admin/history/StatusChip";
import type { HistoryOrdersRow, HistoryOrdersTotals } from "@/types/history";

interface OrdersTableProps {
  rows: HistoryOrdersRow[];
  totals: HistoryOrdersTotals;
  onSelectSession: (sessionId: string) => void;
}

export function OrdersTable({
  rows,
  totals,
  onSelectSession,
}: OrdersTableProps) {
  return (
    <div className="flex flex-col gap-3">
      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-lg border border-outline-variant bg-surface-card shadow-sm lg:block">
        <div className="max-h-[68vh] overflow-auto">
          <table className="w-full border-collapse text-left text-body-sm">
            <thead className="sticky top-0 z-10 border-b border-outline-variant bg-surface text-label-sm font-semibold text-on-surface-variant">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Order</th>
                <th className="px-3 py-3 whitespace-nowrap">Bill No</th>
                <th className="px-3 py-3 whitespace-nowrap">Table</th>
                <th className="px-3 py-3 whitespace-nowrap">Date &amp; Time</th>
                <th className="px-3 py-3 whitespace-nowrap">Status</th>
                <th className="px-3 py-3">Items</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-subtle">
              {rows.map((row) => (
                <tr
                  key={row.order_id}
                  onClick={() => onSelectSession(row.session_id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectSession(row.session_id);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`Open bill ${row.bill_label} for order ${row.order_no}`}
                  className="cursor-pointer transition-colors hover:bg-primary-container/25 focus-visible:bg-primary-container/25 focus-visible:outline-none"
                >
                  <td className="px-4 py-3 font-semibold tabular-nums text-on-surface whitespace-nowrap">
                    #{row.order_no}
                  </td>
                  <td className="px-3 py-3 tabular-nums text-on-surface whitespace-nowrap">
                    {row.bill_label}
                  </td>
                  <td className="px-3 py-3 text-on-surface whitespace-nowrap">
                    {row.table_label}
                  </td>
                  <td className="px-3 py-3 tabular-nums text-on-surface-variant whitespace-nowrap">
                    {formatBillDateTimeIst(row.created_at)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <StatusChip status={row.status} />
                  </td>
                  <td className="max-w-[340px] truncate px-3 py-3 text-on-surface-variant">
                    {row.items_summary || "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-on-surface whitespace-nowrap">
                    {formatPaise(row.total_paise)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="sticky bottom-0 z-10 border-t-2 border-outline-admin bg-surface-container text-body-sm font-bold text-on-surface">
              <tr>
                <td colSpan={6} className="px-4 py-3 text-left">
                  {totals.matching_count} matching {totals.matching_count === 1 ? "order" : "orders"} ({totals.counted_count} counted)
                </td>
                <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                  {formatPaise(totals.counted_total_paise)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Phone Cards */}
      <div className="flex flex-col gap-2.5 lg:hidden">
        {rows.map((row) => (
          <button
            key={row.order_id}
            type="button"
            onClick={() => onSelectSession(row.session_id)}
            className="flex min-h-[48px] w-full cursor-pointer flex-col gap-2 rounded-lg border border-outline-variant bg-surface-card p-4 text-left shadow-sm transition-colors hover:bg-surface-container/50 active:bg-surface-container"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-title-md font-bold tabular-nums text-on-surface">
                    #{row.order_no}
                  </span>
                  <span className="text-label-sm tabular-nums text-on-surface-variant">
                    {row.bill_label}
                  </span>
                </div>
                <p className="mt-0.5 text-label-sm tabular-nums text-on-surface-variant">
                  {formatBillDateTimeIst(row.created_at)} · {row.table_label}
                </p>
              </div>
              <StatusChip status={row.status} />
            </div>

            {row.items_summary ? (
              <p className="line-clamp-2 text-body-sm text-on-surface-variant">
                {row.items_summary}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-1 border-t border-outline-subtle pt-2 font-bold tabular-nums text-on-surface">
              <span>{formatPaise(row.total_paise)}</span>
              <ChevronRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
            </div>
          </button>
        ))}

        {/* Phone Orders Totals Footer Card */}
        <section
          aria-label="Matching orders totals"
          className="flex items-center justify-between gap-3 rounded-lg border border-outline-admin bg-surface-card p-4 shadow-sm"
        >
          <div className="text-body-sm">
            <p className="font-bold text-on-surface">
              {totals.matching_count} matching {totals.matching_count === 1 ? "order" : "orders"}
            </p>
            <p className="text-label-sm text-on-surface-variant">
              {totals.counted_count} counted toward bills
            </p>
          </div>
          <span className="text-title-md font-bold tabular-nums text-on-surface">
            {formatPaise(totals.counted_total_paise)}
          </span>
        </section>
      </div>
    </div>
  );
}
