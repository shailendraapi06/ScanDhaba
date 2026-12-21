"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { tableLabelSchema } from "@/lib/validation/tables";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { TableWithStatus } from "@/app/admin/(panel)/qr/actions";

interface RenameTableDialogProps {
  table: TableWithStatus | null;
  loading: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (label: string) => void;
}

function RenameTableDialogInner({
  table,
  loading,
  error,
  onCancel,
  onConfirm,
}: RenameTableDialogProps & { table: TableWithStatus }) {
  const titleId = useId();
  const [label, setLabel] = useState(table.label);
  const [localError, setLocalError] = useState<string | null>(null);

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
    setLocalError(null);
    const parsed = tableLabelSchema.safeParse(label);
    if (!parsed.success) {
      setLocalError(parsed.error.issues[0]?.message ?? "Enter a valid table name.");
      return;
    }
    onConfirm(parsed.data);
  }

  const displayedError = localError ?? error;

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
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex w-full max-w-sm flex-col gap-4 rounded-lg bg-surface-card p-6 shadow-xl"
      >
        <div>
          <h3 id={titleId} className="text-headline-md font-bold text-on-surface">
            Rename Table
          </h3>
          <p className="mt-1 text-body-sm text-on-surface-variant">
            Renaming does not change the QR code. Already-printed QRs keep
            working.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
          <Input
            type="text"
            maxLength={30}
            value={label}
            autoFocus
            disabled={loading}
            aria-label="Table label"
            placeholder="e.g. Garden 2"
            onChange={(e) => {
              setLabel(e.target.value);
              if (localError) setLocalError(null);
            }}
          />

          {displayedError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md bg-error-container px-3 py-2 text-body-sm font-medium text-on-error-container"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{displayedError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card text-label-lg font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md bg-primary text-label-lg font-semibold text-on-primary hover:opacity-95 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Saving…</span>
                </>
              ) : (
                <span>Save</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RenameTableDialog(props: RenameTableDialogProps) {
  if (!props.table) return null;
  return <RenameTableDialogInner key={props.table.id} {...props} table={props.table} />;
}

interface RegenerateQrDialogProps {
  table: TableWithStatus | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function RegenerateQrDialog({
  table,
  loading,
  onCancel,
  onConfirm,
}: RegenerateQrDialogProps) {
  const baseMessage =
    "The old printed QR code for this table will stop working. You will need to print and replace it.";
  const description = table?.hasOpenSession
    ? `${baseMessage} A customer is sitting at this table right now; their phone will stop updating until they scan the new QR.`
    : baseMessage;

  return (
    <ConfirmDialog
      open={table !== null}
      title={table ? `Regenerate QR for ${table.label}?` : "Regenerate QR?"}
      description={description}
      confirmLabel="Regenerate"
      cancelLabel="Cancel"
      destructive
      loading={loading}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

interface RemoveTableDialogProps {
  table: TableWithStatus | null;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function RemoveTableDialog({
  table,
  loading,
  onCancel,
  onConfirm,
}: RemoveTableDialogProps) {
  const titleId = useId();

  useEffect(() => {
    if (!table?.hasOpenSession) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [table, onCancel]);

  if (!table) return null;

  // Blocked dialog when table has an active open order/session.
  if (table.hasOpenSession) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4"
        role="presentation"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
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
          <div className="flex flex-col gap-1.5">
            <h3
              id={titleId}
              className="text-headline-md font-bold text-on-surface"
            >
              Cannot remove {table.label}
            </h3>
            <p className="text-body-sm text-on-surface-variant">
              This table has an active order. Close the table from the Orders
              page first.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-md bg-charcoal text-label-lg font-semibold text-on-charcoal"
          >
            OK
          </button>
        </div>
      </div>
    );
  }

  const description = table.hasSessionHistory
    ? `"${table.label}" has past orders, so it will be hidden instead of permanently deleted. Your old bills stay safe.`
    : `"${table.label}" has no past orders and will be permanently deleted along with its QR code.`;

  return (
    <ConfirmDialog
      open
      title={`Remove ${table.label}?`}
      description={description}
      confirmLabel="Remove"
      cancelLabel="Cancel"
      destructive
      loading={loading}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
