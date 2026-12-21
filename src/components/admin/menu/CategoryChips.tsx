"use client";

import { cn } from "@/lib/utils";
import type { MenuCategoryRow } from "@/types/database";

interface CategoryChipsProps {
  categories: MenuCategoryRow[];
  selectedCategoryId: string | "all";
  onSelect: (categoryId: string | "all") => void;
}

export function CategoryChips({
  categories,
  selectedCategoryId,
  onSelect,
}: CategoryChipsProps) {
  return (
    <div
      role="tablist"
      aria-label="Filter menu by category"
      className="flex items-center gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible"
    >
      <button
        type="button"
        role="tab"
        aria-selected={selectedCategoryId === "all"}
        onClick={() => onSelect("all")}
        className={cn(
          "min-h-[48px] shrink-0 cursor-pointer rounded-full px-4 text-label-md font-semibold transition-colors",
          selectedCategoryId === "all"
            ? "bg-charcoal text-on-charcoal"
            : "border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container"
        )}
      >
        All
      </button>

      {categories.map((category) => {
        const active = selectedCategoryId === category.id;
        return (
          <button
            key={category.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(category.id)}
            className={cn(
              "min-h-[48px] shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 text-label-md font-semibold transition-colors",
              active
                ? "bg-charcoal text-on-charcoal"
                : "border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container"
            )}
          >
            {category.name}
          </button>
        );
      })}
    </div>
  );
}
