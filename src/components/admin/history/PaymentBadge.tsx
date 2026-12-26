"use client";

import { AlertCircle, CheckCircle2, Clock, MinusCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BillPaymentStatus } from "@/types/bill";

const PAYMENT_META: Record<
  BillPaymentStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  paid: {
    label: "Paid",
    className: "bg-success-container text-on-success-container",
    icon: CheckCircle2,
  },
  part_paid: {
    label: "Part paid",
    className: "bg-warning-container text-on-warning-container",
    icon: Clock,
  },
  unpaid: {
    label: "Unpaid",
    className: "bg-error-container text-on-error-container",
    icon: AlertCircle,
  },
  no_charge: {
    label: "No charge",
    className: "bg-surface-container text-on-surface-variant",
    icon: MinusCircle,
  },
};

export function PaymentBadge({
  status,
  className,
}: {
  status: BillPaymentStatus;
  className?: string;
}) {
  const meta = PAYMENT_META[status] ?? PAYMENT_META.unpaid;
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-label-sm font-semibold whitespace-nowrap",
        meta.className,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
