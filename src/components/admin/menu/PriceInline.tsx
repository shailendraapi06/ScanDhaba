"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { rupeesInputSchema } from "@/lib/validation/menu";

interface PriceInlineProps {
  itemName: string;
  pricePaise: number;
  disabled?: boolean;
  onSave: (newPricePaise: number, rawRupees: string) => Promise<boolean>;
}

function paiseToRupeeString(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

export function PriceInline({
  itemName,
  pricePaise,
  disabled = false,
  onSave,
}: PriceInlineProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => paiseToRupeeString(pricePaise));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  function openEditor() {
    if (disabled) return;
    setDraft(paiseToRupeeString(pricePaise));
    setError(null);
    setEditing(true);
  }

  function cancelEditor() {
    setError(null);
    setEditing(false);
  }

  async function commitEditor() {
    setError(null);
    const parsed = rupeesInputSchema.safeParse(draft);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid price.");
      return;
    }

    if (parsed.data === pricePaise) {
      setEditing(false);
      return;
    }

    setSaving(true);
    const ok = await onSave(parsed.data, draft.trim());
    setSaving(false);

    if (ok) {
      setEditing(false);
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          openEditor();
        }}
        disabled={disabled}
        aria-label={`Edit price for ${itemName}, currently ${formatPaise(pricePaise)}`}
        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 self-start rounded-md bg-surface-container px-2.5 py-1 text-label-lg font-semibold tabular-nums text-on-surface transition-colors hover:bg-outline disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span>{formatPaise(pricePaise)}</span>
        <Pencil
          className="h-3.5 w-3.5 text-on-surface-variant"
          aria-hidden="true"
        />
      </button>
    );
  }

  return (
    <div
      className="flex flex-col gap-1"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="relative flex items-center">
          <span
            className="pointer-events-none absolute left-2.5 text-body-sm font-semibold text-on-surface-variant"
            aria-hidden="true"
          >
            ₹
          </span>
          <input
            ref={inputRef}
            type="number"
            inputMode="decimal"
            min="0"
            max="100000"
            step="0.01"
            value={draft}
            disabled={saving}
            aria-label={`New price in rupees for ${itemName}`}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void commitEditor();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancelEditor();
              }
            }}
            className="h-10 w-24 rounded-md border border-primary bg-surface-card pl-6 pr-2 text-body-md font-medium tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
          />
        </div>

        <button
          type="button"
          onClick={() => void commitEditor()}
          disabled={saving}
          aria-label="Save price"
          className="inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-md bg-primary px-3 text-label-sm font-semibold text-on-primary transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>Save</span>
        </button>

        <button
          type="button"
          onClick={cancelEditor}
          disabled={saving}
          aria-label="Cancel price edit"
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-on-surface-variant transition-colors hover:bg-surface-container disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {error ? (
        <p role="alert" className="text-label-sm font-medium text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
