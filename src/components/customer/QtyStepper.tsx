"use client";

import { cn } from "@/lib/utils";
import { CART_MAX_QTY } from "@/lib/validation/public";

interface QtyStepperProps {
  itemName: string;
  quantity: number;
  min?: number;
  max?: number;
  variant?: "primary" | "neutral";
  disabled?: boolean;
  onIncrement: () => void;
  onDecrement: () => void;
}

export function QtyStepper({
  itemName,
  quantity,
  min = 0,
  max = CART_MAX_QTY,
  variant = "primary",
  disabled = false,
  onIncrement,
  onDecrement,
}: QtyStepperProps) {
  const atMin = disabled || quantity <= min;
  const atMax = disabled || quantity >= max;

  return (
    <div
      className={cn(
        "inline-flex min-h-[48px] shrink-0 items-center rounded-md",
        variant === "primary"
          ? "bg-primary text-on-primary shadow-sm"
          : "border border-outline bg-surface-container text-on-surface"
      )}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDecrement();
        }}
        disabled={atMin}
        aria-label={`Remove one ${itemName}`}
        className="inline-flex min-h-[48px] min-w-[44px] cursor-pointer items-center justify-center text-label-lg font-semibold disabled:cursor-not-allowed disabled:opacity-40"
      >
        −
      </button>

      <span
        aria-live="polite"
        className="min-w-[20px] px-1 text-center text-label-md font-semibold tabular-nums"
      >
        {quantity}
      </span>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onIncrement();
        }}
        disabled={atMax}
        aria-label={`Add one ${itemName}`}
        className="inline-flex min-h-[48px] min-w-[44px] cursor-pointer items-center justify-center text-label-lg font-semibold disabled:cursor-not-allowed disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}
