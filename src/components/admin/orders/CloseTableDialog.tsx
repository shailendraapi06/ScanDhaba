"use client";

import { useEffect, useId, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { Input } from "@/components/ui/input";
import type { AdminTableCardData } from "@/types/adminOrders";

interface CloseTableDialogProps {
  card: AdminTableCardData | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: (sessionId: string, force: boolean, reason: string | null) => void;
}

function getPendingBlockers(card: AdminTableCardData): string[] {
  const blockers: string[] = [];

  const unservedCount = card.orders.filter(
    (o) =>
      o.status === "pending_approval" ||
      o.status === "new" ||
      o.status === "preparing"
  ).length;
  if (unservedCount > 0) {
    blockers.push(
      unservedCount === 1
        ? "1 order is not served yet"
        : `${unservedCount} orders are not served yet`
    );
  }

  if (card.pendingPayments.length > 0 || card.summary.has_pending_payment) {
    blockers.push("A UPI payment is waiting for your check");
  }

  if (card.summary.balance_paise > 0) {
    blockers.push(`${formatPaise(card.summary.balance_paise)} is still unpaid`);
  }

  return blockers;
}

function CloseTableInner({
  card,
  loading,
  onCancel,
  onConfirm,
}: Omit<CloseTableDialogProps, "card"> & { card: AdminTableCardData }) {
  const titleId = useId();
  const [reason, setReason] = useState("");
  const blockers = getPendingBlockers(card);
  const canCloseNormally = blockers.length === 0;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !loading) {
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loading, onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) {
          onCancel();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex w-full max-w-sm flex-col gap-4 rounded-lg bg-surface-card p-6 shadow-xl"
      >
        {canCloseNormally ? (
          <>
            <div className="flex flex-col gap-1.5">
              <h3 id={titleId} className="text-headline-md font-bold text-on-surface">
                Close {card.tableLabel}?
              </h3>
              <p className="text-body-sm text-on-surface-variant">
                Everything is served and paid. The next customer scan will start
                a fresh bill.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={onCancel}
                className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-label-lg font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => onConfirm(card.session.id, false, null)}
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md bg-charcoal text-label-lg font-semibold text-on-charcoal hover:opacity-90 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Close Table</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-container text-on-warning-container">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 id={titleId} className="text-headline-md font-bold text-on-surface">
                  Close {card.tableLabel} anyway?
                </h3>
                <p className="mt-1 text-body-sm text-on-surface-variant">
                  This table still has pending items:
                </p>
              </div>
            </div>

            <ul className="list-disc space-y-1 rounded-md bg-warning-container/60 px-6 py-3 text-body-sm font-medium text-on-warning-container">
              {blockers.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>

            <label className="flex flex-col gap-1">
              <span className="text-label-md font-semibold text-on-surface">
                Reason{" "}
                <span className="font-normal text-on-surface-variant">
                  (optional)
                </span>
              </span>
              <Input
                type="text"
                maxLength={120}
                value={reason}
                disabled={loading}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Guest walked out"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={onCancel}
                className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-label-lg font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  onConfirm(card.session.id, true, reason.trim() || null)
                }
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md bg-error text-label-md font-semibold text-on-error hover:opacity-95 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Close anyway</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function CloseTableDialog(props: CloseTableDialogProps) {
  if (!props.card) return null;
  return (
    <CloseTableInner
      key={props.card.session.id}
      {...props}
      card={props.card}
    />
  );
}
