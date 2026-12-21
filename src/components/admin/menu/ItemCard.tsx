"use client";

import Image from "next/image";
import { Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { VegIndicator } from "@/components/ui/veg-indicator";
import { Switch } from "@/components/ui/switch";
import { PriceInline } from "@/components/admin/menu/PriceInline";
import type { MenuItemRow } from "@/types/database";

interface ItemCardProps {
  item: MenuItemRow;
  categoryName: string;
  onEdit: (item: MenuItemRow) => void;
  onToggleStock: (item: MenuItemRow, nextAvailable: boolean) => void;
  onSavePrice: (
    item: MenuItemRow,
    newPricePaise: number,
    rawRupees: string
  ) => Promise<boolean>;
  stockPending?: boolean;
}

export function ItemCard({
  item,
  categoryName,
  onEdit,
  onToggleStock,
  onSavePrice,
  stockPending = false,
}: ItemCardProps) {
  const initial = item.name.trim().charAt(0).toUpperCase() || "?";

  return (
    <article
      onClick={() => onEdit(item)}
      className={cn(
        "flex cursor-pointer flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface-card p-4 shadow-sm transition-all hover:border-outline-admin lg:p-5",
        !item.is_available && "bg-surface-container/50 opacity-75"
      )}
    >
      <div className="flex items-start gap-3">
        {/* Dish photo or clean first-letter placeholder */}
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-outline-variant bg-primary-container/60">
          {item.image_url ? (
            <Image
              src={item.image_url}
              alt={item.name}
              fill
              sizes="80px"
              loading="lazy"
              className={cn(
                "object-cover",
                !item.is_available && "grayscale-[35%]"
              )}
            />
          ) : (
            <span
              aria-hidden="true"
              className="text-headline-lg font-bold text-on-primary-container-admin"
            >
              {initial}
            </span>
          )}
        </div>

        {/* Details */}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <VegIndicator isVeg={item.is_veg} />
            <span className="truncate text-body-sm text-on-surface-variant">
              {categoryName}
            </span>
            {item.is_popular ? (
              <span className="rounded-full bg-primary-container px-2 py-0.5 text-label-sm font-semibold text-on-primary-container-admin">
                Popular
              </span>
            ) : null}
          </div>

          <h2 className="line-clamp-2 text-title-lg font-semibold leading-snug text-on-surface">
            {item.name}
          </h2>

          <PriceInline
            itemName={item.name}
            pricePaise={item.price_paise}
            onSave={(paise, raw) => onSavePrice(item, paise, raw)}
          />
        </div>

        {/* Edit button */}
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onEdit(item);
          }}
          aria-label={`Edit ${item.name}`}
          className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-md bg-surface-container text-on-surface transition-colors hover:bg-outline"
        >
          <Pencil className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Bottom row: stock status & toggle */}
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex items-center justify-between border-t border-outline-variant pt-3"
      >
        <span
          className={cn(
            "text-label-md font-semibold",
            item.is_available
              ? "text-on-success-container"
              : "text-on-surface-variant"
          )}
        >
          {item.is_available ? "In stock" : "Out of stock"}
        </span>

        <Switch
          checked={item.is_available}
          onCheckedChange={(checked) => onToggleStock(item, checked)}
          disabled={stockPending}
          variant="success"
          aria-label={`Toggle stock for ${item.name}`}
        />
      </div>
    </article>
  );
}
