"use client";

import { ItemCard } from "@/components/customer/ItemCard";
import type { PublicCategory, PublicMenuItem } from "@/types/public";

interface MenuSectionProps {
  category: PublicCategory;
  items: PublicMenuItem[];
  orderingPaused: boolean;
  getQuantity: (itemId: string) => number;
  onOpenDetail: (item: PublicMenuItem) => void;
  onAddOne: (item: PublicMenuItem) => void;
  onDecrementOne: (item: PublicMenuItem) => void;
  sectionRef?: (el: HTMLElement | null) => void;
}

export function MenuSection({
  category,
  items,
  orderingPaused,
  getQuantity,
  onOpenDetail,
  onAddOne,
  onDecrementOne,
  sectionRef,
}: MenuSectionProps) {
  return (
    <section
      id={`cat-${category.id}`}
      data-category-id={category.id}
      ref={sectionRef}
      className="flex scroll-mt-[210px] flex-col gap-3"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-headline text-headline-md text-on-surface">
          {category.name}
        </h2>
        <span className="text-body-md tabular-nums text-on-surface-variant">
          {items.length} {items.length === 1 ? "item" : "items"}
        </span>
      </div>

      <div className="flex flex-col gap-3">
        {items.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            quantity={getQuantity(item.id)}
            orderingPaused={orderingPaused}
            onOpenDetail={onOpenDetail}
            onAddOne={onAddOne}
            onDecrementOne={onDecrementOne}
          />
        ))}
      </div>
    </section>
  );
}
