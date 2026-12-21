"use client";

import { cn } from "@/lib/utils";

export interface SwitchProps {
  id?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  variant?: "primary" | "success";
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}

/**
 * 32x56px pill toggle matching the Stitch admin design.
 */
export function Switch({
  id,
  checked,
  onCheckedChange,
  disabled = false,
  variant = "primary",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: SwitchProps) {
  const activeBg = variant === "success" ? "bg-success" : "bg-primary";

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      disabled={disabled}
      onClick={() => {
        if (!disabled) {
          onCheckedChange(!checked);
        }
      }}
      className={cn(
        "relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        checked ? activeBg : "bg-outline-admin"
      )}
    >
      <span
        className={cn(
          "inline-block h-6 w-6 rounded-full bg-surface-card shadow-sm transition-transform duration-150",
          checked ? "translate-x-6" : "translate-x-0"
        )}
      />
    </button>
  );
}
