"use client";

import { formatPaise } from "@/lib/money";
import { formatBillDateTimeIst } from "@/lib/timezone";
import { PaymentBadge } from "@/components/admin/history/PaymentBadge";
import { StatusChip } from "@/components/admin/history/StatusChip";
import { TotalsRow } from "@/components/admin/history/TotalsRow";
import type { HistoryBillsRow, HistoryBillsTotals } from "@/types/history";

interface BillsTableProps {
  rows: HistoryBillsRow[];
  totals: HistoryBillsTotals;
  onSelectSession: (sessionId: string) => void;
}

function formatOrderNumbers(orderNumbers: number[]): string {
  if (!orderNumbers || orderNumbers.length === 0) return "—";
  return orderNumbers.map((n) => `#${n}`).join(" ");
}

export function BillsTable({
  rows,
  totals,
  onSelectSession,
}: BillsTableProps) {
  return (
    <div className="hidden overflow-hidden rounded-lg border border-outline-variant bg-surface-card shadow-sm lg:block">
      <div className="max-h-[68vh] overflow-auto">
        <table className="w-full border-collapse text-left text-body-sm">
          <thead className="sticky top-0 z-10 border-b border-outline-variant bg-surface text-label-sm font-semibold text-on-surface-variant">
            <tr>
              <th className="px-4 py-3 whitespace-nowrap">Bill No</th>
              <th className="px-3 py-3 whitespace-nowrap">Date &amp; Time</th>
              <th className="px-3 py-3 whitespace-nowrap">Table</th>
              <th className="px-3 py-3 whitespace-nowrap">Orders</th>
              <th className="px-3 py-3 text-right whitespace-nowrap">Items</th>
              <th className="px-3 py-3 text-right whitespace-nowrap">Bill Total</th>
              <th className="px-3 py-3 text-right whitespace-nowrap">Cash</th>
              <th className="px-3 py-3 text-right whitespace-nowrap">UPI</th>
              <th className="px-3 py-3 text-right whitespace-nowrap">Balance</th>
              <th className="px-3 py-3 whitespace-nowrap">Payment</th>
              <th className="px-4 py-3 whitespace-nowrap">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-subtle">
            {rows.map((row) => (
              <tr
                key={row.session_id}
                onClick={() => onSelectSession(row.session_id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectSession(row.session_id);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`Open bill ${row.bill_label}`}
                className="cursor-pointer transition-colors hover:bg-primary-container/25 focus-visible:bg-primary-container/25 focus-visible:outline-none"
              >
                <td className="px-4 py-3 font-semibold tabular-nums text-on-surface whitespace-nowrap">
                  {row.bill_label}
                </td>
                <td className="px-3 py-3 tabular-nums text-on-surface-variant whitespace-nowrap">
                  {formatBillDateTimeIst(row.opened_at)}
                </td>
                <td className="px-3 py-3 text-on-surface whitespace-nowrap">
                  {row.table_label}
                </td>
                <td className="px-3 py-3 tabular-nums text-on-surface-variant whitespace-nowrap">
                  {formatOrderNumbers(row.order_numbers)}
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-on-surface">
                  {row.items_count}
                </td>
                <td className="px-3 py-3 text-right font-semibold tabular-nums text-on-surface whitespace-nowrap">
                  {formatPaise(row.bill_paise)}
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-on-surface-variant whitespace-nowrap">
                  {formatPaise(row.cash_paise)}
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-on-surface-variant whitespace-nowrap">
                  {formatPaise(row.upi_paise)}
                </td>
                <td className="px-3 py-3 text-right font-medium tabular-nums text-on-surface whitespace-nowrap">
                  {formatPaise(row.balance_paise)}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <PaymentBadge status={row.payment_status} />
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <StatusChip status={row.status} />
                </td>
              </tr>
            ))}
          </tbody>
          <TotalsRow totals={totals} />
        </table>
      </div>
    </div>
  );
}
