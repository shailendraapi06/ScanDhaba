import { cn } from "@/lib/utils";

interface VegIndicatorProps {
  isVeg: boolean;
  className?: string;
}

/**
 * Standard Indian FSSAI-style veg (green) / non-veg (red) square indicator.
 */
export function VegIndicator({ isVeg, className }: VegIndicatorProps) {
  return (
    <span
      title={isVeg ? "Veg" : "Non-Veg"}
      aria-label={isVeg ? "Veg" : "Non-Veg"}
      className={cn(
        "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-2 bg-surface-card",
        isVeg ? "border-success" : "border-error",
        className
      )}
    >
      <span
        className={cn(
          "h-2 w-2 rounded-full",
          isVeg ? "bg-success" : "bg-error"
        )}
      />
    </span>
  );
}
