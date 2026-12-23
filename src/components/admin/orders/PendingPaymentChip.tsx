"use client";

import { AlertCircle, Check, Loader2, X } from "lucide-react";
import { formatPaise } from "@/lib/money";
import type { AdminPayment } from "@/types/adminOrders";

interface PendingPaymentChipProps {
  payment: AdminPayment;
  busyAction: string | null;
  onResolve: (paymentId: string, action: "confirm" | "reject") => void;
}

export function PendingPaymentChip({
  payment,
  busyAction,
  onResolve,
}: PendingPaymentChipProps) {
  const isConfirming = busyAction === `pay:${payment.id}:confirm`;
  const isRejecting = busyAction === `pay:${payment.id}:reject`;
  const disabled = busyAction !== null;

  return (
    <div
      role="alert"
      className="flex flex-col gap-2.5 rounded-md border border-warning bg-warning-container/80 p-3 text-on-warning-container"
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <p className="text-body-sm font-semibold">
          Customer says paid{" "}
          <span className="tabular-nums">{formatPaise(payment.amount_paise)}</span>.
          Please verify in your UPI app.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onResolve(payment.id, "confirm")}
          disabled={disabled}
          className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md bg-success px-3 text-label-md font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isConfirming ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Confirm</span>
        </button>

        <button
          type="button"
          onClick={() => onResolve(payment.id, "reject")}
          disabled={disabled}
          className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md border border-error/40 bg-surface-card px-3 text-label-md font-semibold text-on-error-container transition-colors hover:bg-error-container disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isRejecting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <X className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Reject</span>
        </button>
      </div>
    </div>
  );
}
