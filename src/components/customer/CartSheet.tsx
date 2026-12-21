"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { customerReviewHref } from "@/lib/customer/links";
import { ITEM_NOTE_MAX_LENGTH } from "@/lib/validation/public";
import type { CartLine } from "@/lib/customer/cart";
import { VegIndicator } from "@/components/ui/veg-indicator";
import { BottomSheet } from "@/components/customer/BottomSheet";
import { QtyStepper } from "@/components/customer/QtyStepper";
import type { PublicMenuItem, PublicSettings } from "@/types/public";

interface CartSheetProps {
  open: boolean;
  slug: string;
  token: string;
  tableLabel: string;
  lines: CartLine[];
  items: PublicMenuItem[];
  settings: PublicSettings;
  subtotalPaise: number;
  onClose: () => void;
  onIncrement: (itemId: string) => void;
  onDecrement: (itemId: string) => void;
  onRemove: (itemId: string) => void;
  onUpdateNote: (itemId: string, note: string) => void;
}

export function CartSheet({
  open,
  slug,
  token,
  tableLabel,
  lines,
  items,
  settings,
  subtotalPaise,
  onClose,
  onIncrement,
  onDecrement,
  onRemove,
  onUpdateNote,
}: CartSheetProps) {
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const itemMap = new Map<string, PublicMenuItem>();
  for (const item of items) {
    itemMap.set(item.id, item);
  }

  const showTaxesNote = settings.tax_enabled && !settings.prices_include_tax;

  function startNoteEdit(line: CartLine) {
    setEditingNoteId(line.menu_item_id);
    setNoteDraft(line.note);
  }

  function saveNoteEdit(itemId: string) {
    onUpdateNote(itemId, noteDraft);
    setEditingNoteId(null);
    setNoteDraft("");
  }

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        setEditingNoteId(null);
        onClose();
      }}
      title="Your Order"
      headerBadge={
        <span className="shrink-0 rounded-full bg-primary-container px-2.5 py-0.5 text-label-md font-semibold text-on-primary-container">
          {tableLabel}
        </span>
      }
    >
      <div className="flex flex-col gap-4 pt-1">
        <div className="flex flex-col divide-y divide-outline-subtle">
          {lines.map((line) => {
            const item = itemMap.get(line.menu_item_id);
            if (!item) return null;
            const lineTotal = item.price_paise * line.quantity;
            const isEditingNote = editingNoteId === line.menu_item_id;

            return (
              <div
                key={line.menu_item_id}
                className="flex flex-col gap-2 py-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => startNoteEdit(line)}
                    className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <VegIndicator isVeg={item.is_veg} />
                      <span className="truncate font-headline text-title-md text-on-surface">
                        {item.name}
                      </span>
                    </div>

                    <span className="text-body-md font-semibold tabular-nums text-primary-text">
                      {formatPaise(lineTotal)}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant">
                      <Pencil className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {line.note ? `Note: ${line.note}` : "Add a note"}
                      </span>
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <QtyStepper
                      itemName={item.name}
                      quantity={line.quantity}
                      min={0}
                      variant="neutral"
                      onIncrement={() => onIncrement(line.menu_item_id)}
                      onDecrement={() => onDecrement(line.menu_item_id)}
                    />
                    <button
                      type="button"
                      onClick={() => onRemove(line.menu_item_id)}
                      aria-label={`Remove ${item.name} from cart`}
                      className="inline-flex h-12 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isEditingNote ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={ITEM_NOTE_MAX_LENGTH}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Less spicy, no onion"
                      aria-label={`Note for ${item.name}`}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          saveNoteEdit(line.menu_item_id);
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          setEditingNoteId(null);
                        }
                      }}
                      className="min-h-[48px] flex-1 rounded-md border border-primary bg-surface px-3 text-base text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <button
                      type="button"
                      onClick={() => saveNoteEdit(line.menu_item_id)}
                      className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-label-md font-semibold text-on-primary"
                    >
                      Save
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Subtotal summary only (tax computed on server in M7) */}
        <div className="flex flex-col gap-1 rounded-md bg-surface p-4">
          <div className="flex items-center justify-between">
            <span className="text-body-md text-on-surface-variant">
              Subtotal
            </span>
            <span className="font-headline text-title-md tabular-nums text-on-surface">
              {formatPaise(subtotalPaise)}
            </span>
          </div>
          {showTaxesNote ? (
            <p className="text-xs text-on-surface-variant">
              Taxes are added at checkout
            </p>
          ) : null}
        </div>

        <Link
          href={customerReviewHref(slug, token)}
          onClick={onClose}
          className="inline-flex min-h-[52px] w-full items-center justify-center rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95"
        >
          Continue
        </Link>
      </div>
    </BottomSheet>
  );
}
