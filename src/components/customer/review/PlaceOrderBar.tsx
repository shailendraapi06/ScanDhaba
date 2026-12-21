"use client";

import { Loader2 } from "lucide-react";
import { formatPaise } from "@/lib/money";

interface PlaceOrderBarProps {
  totalPaise: number;
  submitting: boolean;
  disabled: boolean;
  onPlaceOrder: () => void;
}

export function PlaceOrderBar({
  totalPaise,
  submitting,
  disabled,
  onPlaceOrder,
}: PlaceOrderBarProps) {
  return (
    <div className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t border-outline-subtle bg-surface/95 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-sm">
      <button
        type="button"
        onClick={onPlaceOrder}
        disabled={disabled || submitting}
        className="inline-flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-6 text-label-lg font-semibold tabular-nums text-on-primary shadow-sm transition-transform duration-150 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>Placing order…</span>
          </>
        ) : (
          <span>Place Order {formatPaise(totalPaise)}</span>
        )}
      </button>
    </div>
  );
}
