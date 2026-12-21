"use client";

import { Loader2, Minus, Plus, QrCode } from "lucide-react";

interface TableGeneratorProps {
  count: number;
  activeCount: number;
  generating: boolean;
  addingOne: boolean;
  onCountChange: (nextCount: number) => void;
  onGenerate: () => void;
  onAddOne: () => void;
}

export function TableGenerator({
  count,
  activeCount,
  generating,
  addingOne,
  onCountChange,
  onGenerate,
  onAddOne,
}: TableGeneratorProps) {
  const busy = generating || addingOne;
  const showExtraNote = activeCount > 0 && count < activeCount;

  return (
    <div className="flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm lg:col-span-2">
      <div>
        <h2 className="text-headline-md font-bold text-on-surface">
          How many tables do you have?
        </h2>
        <p className="mt-1 text-body-sm text-on-surface-variant lg:text-body-md">
          Set your table count and generate QR codes in one click. Existing
          tables are never deleted automatically.
        </p>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        <div className="flex items-center justify-between gap-3 sm:justify-start">
          <button
            type="button"
            onClick={() => onCountChange(Math.max(1, count - 1))}
            disabled={busy || count <= 1}
            aria-label="Decrease tables"
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-container text-on-surface transition-colors hover:bg-outline disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-6 w-6" aria-hidden="true" />
          </button>

          <input
            type="number"
            min={1}
            max={100}
            value={count}
            disabled={busy}
            aria-label="Number of tables"
            onChange={(e) => {
              const parsed = Number.parseInt(e.target.value, 10);
              if (Number.isFinite(parsed)) {
                onCountChange(Math.max(1, Math.min(100, parsed)));
              }
            }}
            className="h-12 w-16 rounded-md border border-transparent bg-transparent text-center text-display-lg-mobile font-bold tabular-nums text-on-surface focus:border-primary focus:bg-surface-card focus:outline-none focus:ring-2 focus:ring-primary/20 lg:text-display-lg"
          />

          <button
            type="button"
            onClick={() => onCountChange(Math.min(100, count + 1))}
            disabled={busy || count >= 100}
            aria-label="Increase tables"
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-container text-on-surface transition-colors hover:bg-outline disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onGenerate}
            disabled={busy}
            className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-initial"
          >
            {generating ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Generating…</span>
              </>
            ) : (
              <>
                <QrCode className="h-5 w-5" aria-hidden="true" />
                <span>Generate QR Codes</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onAddOne}
            disabled={busy}
            className="flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
          >
            {addingOne ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Add table</span>
          </button>
        </div>
      </div>

      {showExtraNote ? (
        <p className="rounded-md bg-surface-container px-3.5 py-2 text-body-sm text-on-surface-variant">
          You already have {activeCount}{" "}
          {activeCount === 1 ? "table" : "tables"}. Use Remove on a table card
          to delete extra tables.
        </p>
      ) : null}
    </div>
  );
}
