"use client";

import { ChevronRight } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatBillDateTimeIst } from "@/lib/timezone";
import { PaymentBadge } from "@/components/admin/history/PaymentBadge";
import { StatusChip } from "@/components/admin/history/StatusChip";
import type { HistoryBillsRow } from "@/types/history";

interface BillCardProps {
  row: HistoryBillsRow;
  onSelect: (sessionId: string) => void;
}

export function BillCard({ row, onSelect }: BillCardProps) {
  const orderText =
    row.order_numbers && row.order_numbers.length > 0
      ? row.order_numbers.map((n) => `#${n}`).join(" ")
      : "No counted orders";

  return (
    <button
      type="button"
      onClick={() => onSelect(row.session_id)}
      className="flex min-h-[48px] w-full cursor-pointer flex-col gap-2.5 rounded-lg border border-outline-variant bg-surface-card p-4 text-left shadow-sm transition-colors hover:bg-surface-container/50 active:bg-surface-container"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-title-md font-bold tabular-nums text-on-surface">
              {row.bill_label}
            </span>
            <StatusChip status={row.status} />
          </div>
          <p className="mt-0.5 text-label-sm tabular-nums text-on-surface-variant">
            {formatBillDateTimeIst(row.opened_at)} · {row.table_label}
          </p>
        </div>

        <PaymentBadge status={row.payment_status} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-subtle pt-2 text-body-sm">
        <div className="min-w-0 text-label-sm text-on-surface-variant">
          <span className="tabular-nums">{orderText}</span>
          <span> · {row.items_count} {row.items_count === 1 ? "item" : "items"}</span>
        </div>

        <div className="flex items-center gap-1 font-bold tabular-nums text-on-surface">
          <span>{formatPaise(row.bill_paise)}</span>
          <ChevronRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-md bg-surface px-2.5 py-2 text-label-sm tabular-nums">
        <div>
          <span className="block text-on-surface-variant">Cash</span>
          <span className="font-semibold text-on-surface">
            {formatPaise(row.cash_paise)}
          </span>
        </div>
        <div>
          <span className="block text-on-surface-variant">UPI</span>
          <span className="font-semibold text-on-surface">
            {formatPaise(row.upi_paise)}
          </span>
        </div>
        <div className="text-right">
          <span className="block text-on-surface-variant">Balance</span>
          <span className="font-semibold text-on-surface">
            {formatPaise(row.balance_paise)}
          </span>
        </div>
      </div>
    </button>
  );
}
