"use client";

import { CheckCircle2, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPaise } from "@/lib/money";
import type { PaymentMethod, PaymentState } from "@/lib/status";

const METHOD_NAMES: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi_counter: "UPI at counter",
  upi_online: "UPI",
};

interface PaymentBadgeProps {
  paymentStatus: PaymentState;
  balancePaise: number;
  paidMethods: PaymentMethod[];
  highlighted?: boolean;
}

export function PaymentBadge({
  paymentStatus,
  balancePaise,
  paidMethods,
  highlighted = false,
}: PaymentBadgeProps) {
  const methodsText = paidMethods.map((m) => METHOD_NAMES[m]).join(", ");

  if (paymentStatus === "paid") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full bg-success-container px-3 py-1 text-label-md font-semibold text-on-success-container transition-shadow duration-300 motion-reduce:transition-none",
          highlighted && "ring-2 ring-success/60"
        )}
      >
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{methodsText ? `Paid by ${methodsText}` : "Paid"}</span>
      </span>
    );
  }

  if (paymentStatus === "part_paid") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full bg-warning-container px-3 py-1 text-label-md font-semibold text-on-warning-container transition-shadow duration-300 motion-reduce:transition-none",
          highlighted && "ring-2 ring-warning/60"
        )}
      >
        <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="tabular-nums">
          Part paid · Balance {formatPaise(balancePaise)}
        </span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-warning-container px-3 py-1 text-label-md font-semibold text-on-warning-container transition-shadow duration-300 motion-reduce:transition-none",
        highlighted && "ring-2 ring-warning/60"
      )}
    >
      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Unpaid</span>
    </span>
  );
}
