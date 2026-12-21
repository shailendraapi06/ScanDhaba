"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { PublicCategory } from "@/types/public";

interface CategoryChipsProps {
  categories: PublicCategory[];
  activeCategoryId: string;
  onSelect: (categoryId: string) => void;
}

export function CategoryChips({
  categories,
  activeCategoryId,
  onSelect,
}: CategoryChipsProps) {
  const chipRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  useEffect(() => {
    const el = chipRefs.current.get(activeCategoryId);
    if (el) {
      el.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [activeCategoryId]);

  return (
    <nav
      aria-label="Menu categories"
      className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1"
    >
      <button
        ref={(el) => {
          if (el) chipRefs.current.set("all", el);
          else chipRefs.current.delete("all");
        }}
        type="button"
        aria-pressed={activeCategoryId === "all"}
        onClick={() => onSelect("all")}
        className={cn(
          "inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-4 text-label-md font-semibold transition-colors duration-150",
          activeCategoryId === "all"
            ? "bg-primary text-on-primary shadow-sm"
            : "border border-outline bg-surface-card text-on-surface"
        )}
      >
        All
      </button>

      {categories.map((category) => {
        const active = activeCategoryId === category.id;
        return (
          <button
            key={category.id}
            ref={(el) => {
              if (el) chipRefs.current.set(category.id, el);
              else chipRefs.current.delete(category.id);
            }}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(category.id)}
            className={cn(
              "inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-4 text-label-md font-semibold transition-colors duration-150",
              active
                ? "bg-primary text-on-primary shadow-sm"
                : "border border-outline bg-surface-card text-on-surface"
            )}
          >
            {category.name}
          </button>
        );
      })}
    </nav>
  );
}
