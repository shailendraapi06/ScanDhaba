"use client";

import { CheckCircle2, Clock } from "lucide-react";
import { formatPaise } from "@/lib/money";
import type { AdminPayment, AdminTableCardData } from "@/types/adminOrders";

const METHOD_LABELS: Record<AdminPayment["method"], string> = {
  cash: "Cash",
  upi_counter: "UPI at counter",
  upi_online: "UPI online",
};

interface PaymentBadgeProps {
  summary: AdminTableCardData["summary"];
  payments: AdminPayment[];
}

export function PaymentBadge({ summary, payments }: PaymentBadgeProps) {
  const confirmedMethods = Array.from(
    new Set(
      payments
        .filter((p) => p.status === "confirmed")
        .map((p) => METHOD_LABELS[p.method])
    )
  );

  if (summary.bill_paise === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-1 text-label-sm font-semibold text-on-surface-variant">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>NO BILL</span>
      </span>
    );
  }

  if (summary.payment_status === "paid") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-1 text-label-sm font-semibold text-on-success-container">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          PAID
          {confirmedMethods.length > 0 ? ` · ${confirmedMethods.join(", ")}` : ""}
        </span>
      </span>
    );
  }

  if (summary.payment_status === "part_paid") {
    return (
      <div className="flex flex-col items-end gap-0.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-warning-container px-2.5 py-1 text-label-sm font-semibold text-on-warning-container">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>PART PAID</span>
        </span>
        <span className="text-label-sm font-medium tabular-nums text-on-warning-container">
          Balance {formatPaise(summary.balance_paise)}
        </span>
        <span className="text-xs tabular-nums text-on-surface-variant">
          Paid {formatPaise(summary.paid_paise)}
          {confirmedMethods.length > 0 ? ` (${confirmedMethods.join(", ")})` : ""}
        </span>
      </div>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning-container px-2.5 py-1 text-label-sm font-semibold text-on-warning-container">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>UNPAID</span>
    </span>
  );
}
