"use client";

import { ChevronUp } from "lucide-react";
import { formatPaise } from "@/lib/money";

interface CartBarProps {
  totalQty: number;
  subtotalPaise: number;
  onOpen: () => void;
}

export function CartBar({ totalQty, subtotalPaise, onOpen }: CartBarProps) {
  if (totalQty <= 0) return null;

  return (
    <div className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-2">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`View order, ${totalQty} ${totalQty === 1 ? "item" : "items"}, subtotal ${formatPaise(subtotalPaise)}`}
        className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-2 rounded-md bg-primary px-4 py-3 text-on-primary shadow-[0_-4px_20px_rgba(31,41,55,0.14)] transition-transform duration-150 active:scale-[0.99]"
      >
        <span className="text-label-lg font-semibold tabular-nums">
          {totalQty} {totalQty === 1 ? "item" : "items"} |{" "}
          {formatPaise(subtotalPaise)}
        </span>

        <span className="inline-flex items-center gap-1 text-label-lg font-semibold">
          <span>View Order</span>
          <ChevronUp className="h-5 w-5" aria-hidden="true" />
        </span>
      </button>
    </div>
  );
}
