"use client";

import Link from "next/link";
import { AlertCircle, ChevronRight, PauseCircle, X } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { customerStatusHref } from "@/lib/customer/links";

export function OrderingPausedBanner() {
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning-container px-3.5 py-3 text-body-md text-on-warning-container"
    >
      <PauseCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <span>
        Ordering is paused right now. You can still browse the menu.
      </span>
    </div>
  );
}

export function ActiveOrderBanner({
  slug,
  token,
  billPaise,
}: {
  slug: string;
  token: string;
  billPaise: number;
}) {
  return (
    <Link
      href={customerStatusHref(slug, token)}
      className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg border border-success/30 bg-success-container px-3.5 py-2.5 text-on-success-container transition-opacity hover:opacity-95"
    >
      <span className="text-body-md font-medium">
        Your table has an active order{" "}
        <span className="font-semibold tabular-nums">
          ({formatPaise(billPaise)})
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-0.5 text-label-md font-semibold">
        <span>View order</span>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </span>
    </Link>
  );
}

export function CartReconcileNotice({
  onDismiss,
}: {
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning-container px-3.5 py-2.5 text-body-md text-on-warning-container"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="flex-1">
        Some items are no longer available and were removed from your cart.
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notice"
        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-black/5"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
