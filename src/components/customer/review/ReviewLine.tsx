"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { CART_MAX_QTY, ITEM_NOTE_MAX_LENGTH } from "@/lib/validation/public";
import type { CartLine } from "@/lib/customer/cart";
import { VegIndicator } from "@/components/ui/veg-indicator";
import { QtyStepper } from "@/components/customer/QtyStepper";
import type { PublicMenuItem } from "@/types/public";

interface ReviewLineProps {
  line: CartLine;
  item: PublicMenuItem;
  disabled?: boolean;
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove: () => void;
  onUpdateNote: (note: string) => void;
}

export function ReviewLine({
  line,
  item,
  disabled = false,
  onIncrement,
  onDecrement,
  onRemove,
  onUpdateNote,
}: ReviewLineProps) {
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(line.note);

  const lineTotalPaise = item.price_paise * line.quantity;
  const atMax = line.quantity >= CART_MAX_QTY;

  function openNoteEditor() {
    if (disabled) return;
    setNoteDraft(line.note);
    setEditingNote(true);
  }

  function saveNote() {
    onUpdateNote(noteDraft);
    setEditingNote(false);
  }

  return (
    <div className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={openNoteEditor}
          disabled={disabled}
          className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 text-left disabled:cursor-not-allowed"
        >
          <div className="flex items-center gap-1.5">
            <VegIndicator isVeg={item.is_veg} />
            <h2 className="truncate font-headline text-title-md text-on-surface">
              {item.name}
            </h2>
          </div>

          <p className="text-body-md tabular-nums text-on-surface-variant">
            {formatPaise(item.price_paise)} × {line.quantity} ={" "}
            <span className="font-semibold text-primary-text">
              {formatPaise(lineTotalPaise)}
            </span>
          </p>

          <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant">
            <Pencil className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {line.note ? `Note: ${line.note}` : "Add a note"}
            </span>
          </span>
        </button>

        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <div className="flex items-center gap-1">
            <QtyStepper
              itemName={item.name}
              quantity={line.quantity}
              min={0}
              max={CART_MAX_QTY}
              variant="neutral"
              disabled={disabled}
              onIncrement={onIncrement}
              onDecrement={onDecrement}
            />
            <button
              type="button"
              onClick={onRemove}
              disabled={disabled}
              aria-label={`Remove ${item.name}`}
              className="inline-flex h-12 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-on-surface-variant hover:bg-error-container hover:text-on-error-container disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {atMax ? (
            <span className="text-xs font-medium text-on-surface-variant">
              Max {CART_MAX_QTY}
            </span>
          ) : null}
        </div>
      </div>

      {editingNote ? (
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
                saveNote();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setEditingNote(false);
              }
            }}
            className="min-h-[48px] flex-1 rounded-md border border-primary bg-surface px-3 text-base text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <button
            type="button"
            onClick={saveNote}
            className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-label-md font-semibold text-on-primary"
          >
            Save
          </button>
        </div>
      ) : null}
    </div>
  );
}
