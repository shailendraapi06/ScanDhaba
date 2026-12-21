"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { formatPaise } from "@/lib/money";
import { CART_MAX_QTY } from "@/lib/validation/public";
import { VegIndicator } from "@/components/ui/veg-indicator";
import { QtyStepper } from "@/components/customer/QtyStepper";
import type { PublicMenuItem } from "@/types/public";

interface ItemCardProps {
  item: PublicMenuItem;
  quantity: number;
  orderingPaused: boolean;
  onOpenDetail: (item: PublicMenuItem) => void;
  onAddOne: (item: PublicMenuItem) => void;
  onDecrementOne: (item: PublicMenuItem) => void;
}

export function ItemCard({
  item,
  quantity,
  orderingPaused,
  onOpenDetail,
  onAddOne,
  onDecrementOne,
}: ItemCardProps) {
  const initial = item.name.trim().charAt(0).toUpperCase() || "?";
  const unavailable = !item.is_available;
  const atMax = quantity >= CART_MAX_QTY;

  return (
    <article
      className={cn(
        "grid grid-cols-[1fr_100px] items-center gap-3 rounded-lg bg-surface-card p-3 shadow-[0_2px_10px_rgba(31,41,55,0.06)]",
        unavailable && "bg-surface-container/60 opacity-70"
      )}
    >
      {/* Left column: details + price + ADD/stepper */}
      <div className="flex min-w-0 flex-col gap-1">
        <button
          type="button"
          onClick={() => onOpenDetail(item)}
          className="flex cursor-pointer flex-col gap-1 rounded-sm text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="flex items-center gap-1.5">
            <VegIndicator isVeg={item.is_veg} />
            <h3 className="truncate font-headline text-title-md text-on-surface-card">
              {item.name}
            </h3>
          </div>

          {item.is_popular ? (
            <span className="self-start rounded-full bg-primary-container px-2 py-0.5 text-xs font-semibold text-on-primary-container">
              Popular
            </span>
          ) : null}

          {item.description ? (
            <p className="truncate text-body-md text-on-surface-variant">
              {item.description}
            </p>
          ) : null}
        </button>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="font-headline text-label-lg font-bold tabular-nums text-primary-text">
            {formatPaise(item.price_paise)}
          </span>

          {unavailable ? (
            <span className="rounded-md bg-surface-container px-3 py-2 text-label-md font-semibold text-on-surface-variant">
              Out of stock
            </span>
          ) : orderingPaused ? null : quantity > 0 ? (
            <div className="flex flex-col items-end gap-0.5">
              <QtyStepper
                itemName={item.name}
                quantity={quantity}
                variant="primary"
                onIncrement={() => onAddOne(item)}
                onDecrement={() => onDecrementOne(item)}
              />
              {atMax ? (
                <span className="text-xs font-medium text-on-surface-variant">
                  Max {CART_MAX_QTY}
                </span>
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAddOne(item)}
              aria-label={`Add ${item.name}`}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md bg-primary-container px-6 text-label-md font-semibold text-on-primary-container transition-colors duration-150 hover:bg-primary hover:text-on-primary"
            >
              ADD
            </button>
          )}
        </div>
      </div>

      {/* Right column: lazy-loaded photo or clean initial placeholder */}
      <button
        type="button"
        onClick={() => onOpenDetail(item)}
        aria-label={`View ${item.name} details`}
        className="relative flex h-[100px] w-[100px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md bg-primary-container/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt={item.name}
            fill
            sizes="100px"
            loading="lazy"
            className={cn("object-cover", unavailable && "grayscale")}
          />
        ) : (
          <span
            aria-hidden="true"
            className="font-headline text-headline-lg text-on-primary-container"
          >
            {initial}
          </span>
        )}
      </button>
    </article>
  );
}
