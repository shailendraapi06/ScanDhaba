"use client";

import { useState } from "react";
import Image from "next/image";
import { formatPaise } from "@/lib/money";
import { CART_MAX_QTY, ITEM_NOTE_MAX_LENGTH } from "@/lib/validation/public";
import { cn } from "@/lib/utils";
import { VegIndicator } from "@/components/ui/veg-indicator";
import { BottomSheet } from "@/components/customer/BottomSheet";
import { QtyStepper } from "@/components/customer/QtyStepper";
import type { PublicMenuItem } from "@/types/public";

interface ItemSheetProps {
  item: PublicMenuItem | null;
  existingQuantity: number;
  existingNote: string;
  orderingPaused: boolean;
  onClose: () => void;
  onSubmit: (item: PublicMenuItem, quantity: number, note: string) => void;
}

function ItemSheetInner({
  item,
  existingQuantity,
  existingNote,
  orderingPaused,
  onClose,
  onSubmit,
}: ItemSheetProps & { item: PublicMenuItem }) {
  const isEditing = existingQuantity > 0;
  const [quantity, setQuantity] = useState(
    existingQuantity > 0 ? Math.min(CART_MAX_QTY, existingQuantity) : 1
  );
  const [note, setNote] = useState(existingNote);

  const initial = item.name.trim().charAt(0).toUpperCase() || "?";
  const unavailable = !item.is_available;
  const lineTotal = item.price_paise * quantity;
  const atMax = quantity >= CART_MAX_QTY;

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={item.name}
      hideHeaderTitle
    >
      <div className="flex flex-col gap-4 pt-1">
        {/* Large photo or initial placeholder */}
        <div className="relative flex h-48 w-full items-center justify-center overflow-hidden rounded-lg bg-primary-container/60">
          {item.image_url ? (
            <Image
              src={item.image_url}
              alt={item.name}
              fill
              sizes="(max-width: 480px) 100vw, 448px"
              className={cn("object-cover", unavailable && "grayscale")}
            />
          ) : (
            <span
              aria-hidden="true"
              className="font-headline text-5xl font-bold text-on-primary-container"
            >
              {initial}
            </span>
          )}
        </div>

        {/* Title, veg indicator, price, description */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <VegIndicator isVeg={item.is_veg} />
              <h2 className="font-headline text-headline-md text-on-surface">
                {item.name}
              </h2>
            </div>
            <span className="shrink-0 font-headline text-headline-md tabular-nums text-primary-text">
              {formatPaise(item.price_paise)}
            </span>
          </div>

          {item.is_popular ? (
            <span className="self-start rounded-full bg-primary-container px-2.5 py-0.5 text-xs font-semibold text-on-primary-container">
              Popular
            </span>
          ) : null}

          {item.description ? (
            <p className="text-body-md text-on-surface-variant">
              {item.description}
            </p>
          ) : null}
        </div>

        {unavailable ? (
          <div className="rounded-md bg-surface-container px-4 py-3 text-center text-label-md font-semibold text-on-surface-variant">
            Out of stock right now
          </div>
        ) : orderingPaused ? (
          <div className="rounded-md bg-warning-container px-4 py-3 text-center text-label-md font-semibold text-on-warning-container">
            Ordering is paused right now
          </div>
        ) : (
          <>
            {/* Optional note */}
            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-label-md font-semibold text-on-surface">
                  Optional note
                </span>
                <span className="text-xs tabular-nums text-on-surface-variant">
                  {note.length}/{ITEM_NOTE_MAX_LENGTH}
                </span>
              </div>
              <input
                type="text"
                maxLength={ITEM_NOTE_MAX_LENGTH}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Less spicy, no onion"
                className="min-h-[48px] w-full rounded-md border border-outline bg-surface px-4 text-base text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>

            {/* Quantity stepper + primary Add/Update button */}
            <div className="flex flex-col gap-1 pt-1">
              <div className="flex items-center gap-3">
                <QtyStepper
                  itemName={item.name}
                  quantity={quantity}
                  min={1}
                  max={CART_MAX_QTY}
                  variant="neutral"
                  onIncrement={() =>
                    setQuantity((q) => Math.min(CART_MAX_QTY, q + 1))
                  }
                  onDecrement={() => setQuantity((q) => Math.max(1, q - 1))}
                />

                <button
                  type="button"
                  onClick={() => {
                    onSubmit(item, quantity, note);
                    onClose();
                  }}
                  className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-label-lg font-semibold tabular-nums text-on-primary shadow-sm transition-opacity hover:opacity-95"
                >
                  {isEditing
                    ? `Update ${formatPaise(lineTotal)}`
                    : `Add ${formatPaise(lineTotal)}`}
                </button>
              </div>
              {atMax ? (
                <p className="text-xs font-medium text-on-surface-variant">
                  Maximum {CART_MAX_QTY} per item in one order.
                </p>
              ) : null}
            </div>
          </>
        )}
      </div>
    </BottomSheet>
  );
}

export function ItemSheet(props: ItemSheetProps) {
  if (!props.item) return null;
  return (
    <ItemSheetInner
      key={`${props.item.id}:${props.existingQuantity}:${props.existingNote}`}
      {...props}
      item={props.item}
    />
  );
}
