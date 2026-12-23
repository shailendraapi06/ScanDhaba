"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { AlertCircle, Banknote, Loader2, QrCode, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPaise, rupeesToPaise } from "@/lib/money";
import { Input } from "@/components/ui/input";
import type { AdminTableCardData } from "@/types/adminOrders";

interface MarkPaidSheetProps {
  card: AdminTableCardData | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: (
    sessionId: string,
    amountPaise: number,
    method: "cash" | "upi_counter"
  ) => void;
}

function paiseToInput(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

function MarkPaidInner({
  card,
  loading,
  onCancel,
  onConfirm,
}: Omit<MarkPaidSheetProps, "card"> & { card: AdminTableCardData }) {
  const titleId = useId();
  const balancePaise = card.summary.balance_paise;

  const [method, setMethod] = useState<"cash" | "upi_counter">("cash");
  const [amountInput, setAmountInput] = useState(() =>
    paiseToInput(balancePaise)
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !loading) {
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loading, onCancel]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const raw = amountInput.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      setError("Enter a valid amount in rupees (up to 2 decimal places).");
      return;
    }

    const parsedRupees = Number(raw);
    if (!Number.isFinite(parsedRupees) || parsedRupees <= 0) {
      setError("Payment amount must be greater than ₹0.");
      return;
    }

    const amountPaise = rupeesToPaise(parsedRupees);
    if (amountPaise <= 0) {
      setError("Payment amount must be greater than ₹0.");
      return;
    }

    if (amountPaise > balancePaise) {
      setError(
        `Amount cannot be more than the balance due (${formatPaise(balancePaise)}).`
      );
      return;
    }

    onConfirm(card.session.id, amountPaise, method);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/50 lg:items-center lg:p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex w-full max-w-md flex-col gap-4 rounded-t-[20px] bg-surface-card p-6 pb-[calc(24px+env(safe-area-inset-bottom))] shadow-2xl lg:max-w-sm lg:rounded-lg lg:pb-6"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 id={titleId} className="text-headline-md font-bold text-on-surface">
              Mark {card.tableLabel} Paid
            </h3>
            <p className="text-body-sm tabular-nums text-on-surface-variant">
              Balance due: {formatPaise(balancePaise)}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close payment dialog"
            className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-md bg-surface-container text-on-surface hover:bg-outline disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <span className="text-label-md font-semibold text-on-surface">
              Payment method
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                aria-pressed={method === "cash"}
                onClick={() => setMethod("cash")}
                className={cn(
                  "flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-md text-label-md font-semibold transition-colors",
                  method === "cash"
                    ? "border-2 border-primary bg-primary-container text-on-primary-container-admin"
                    : "border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container"
                )}
              >
                <Banknote className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Cash</span>
              </button>

              <button
                type="button"
                disabled={loading}
                aria-pressed={method === "upi_counter"}
                onClick={() => setMethod("upi_counter")}
                className={cn(
                  "flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-md text-label-md font-semibold transition-colors",
                  method === "upi_counter"
                    ? "border-2 border-primary bg-primary-container text-on-primary-container-admin"
                    : "border border-outline-admin bg-surface-card text-on-surface hover:bg-surface-container"
                )}
              >
                <QrCode className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>UPI at counter</span>
              </button>
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-label-md font-semibold text-on-surface">
              Amount received (₹)
            </span>
            <Input
              type="number"
              inputMode="decimal"
              min="0.01"
              max={paiseToInput(balancePaise)}
              step="0.01"
              value={amountInput}
              disabled={loading}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (error) setError(null);
              }}
              className="tabular-nums"
              required
            />
            <span className="text-label-sm text-on-surface-variant">
              Edit for a partial payment (up to {formatPaise(balancePaise)}).
            </span>
          </label>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md bg-error-container px-3 py-2 text-body-sm font-medium text-on-error-container"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-primary text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Saving payment…</span>
              </>
            ) : (
              <span>Confirm Payment</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export function MarkPaidSheet(props: MarkPaidSheetProps) {
  if (!props.card) return null;
  return (
    <MarkPaidInner
      key={`${props.card.session.id}:${props.card.summary.balance_paise}`}
      {...props}
      card={props.card}
    />
  );
}
