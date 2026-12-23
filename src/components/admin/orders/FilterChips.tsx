"use client";

import { cn } from "@/lib/utils";
import type { OrdersFilter } from "@/types/adminOrders";

interface FilterChipsProps {
  activeFilter: OrdersFilter;
  counts: Record<OrdersFilter, number>;
  onSelect: (filter: OrdersFilter) => void;
}

const FILTER_OPTIONS: { id: OrdersFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unpaid", label: "Unpaid" },
  { id: "preparing", label: "Preparing" },
  { id: "served", label: "Served" },
];

export function FilterChips({
  activeFilter,
  counts,
  onSelect,
}: FilterChipsProps) {
  return (
    <section
      aria-label="Filter orders"
      className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
    >
      {FILTER_OPTIONS.map((option) => {
        const active = activeFilter === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(option.id)}
            className={cn(
              "inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center rounded-full px-5 text-label-md font-semibold tabular-nums transition-colors",
              active
                ? "bg-charcoal text-on-charcoal"
                : "border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container"
            )}
          >
            {option.label} ({counts[option.id]})
          </button>
        );
      })}
    </section>
  );
}
