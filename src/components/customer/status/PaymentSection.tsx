"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Store,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { submitUpiClaim } from "@/lib/customer/claimUpi";
import { UpiPayPanel } from "@/components/customer/status/UpiPayPanel";
import { ClaimDialog } from "@/components/customer/status/ClaimDialog";
import type {
  PublicActiveSession,
  PublicSessionResponse,
  PublicUpiPayload,
} from "@/types/public";

interface PaymentSectionProps {
  slug: string;
  token: string;
  restaurantName: string;
  settings: PublicSessionResponse["settings"];
  session: PublicActiveSession;
  upi: PublicUpiPayload | null;
  onClaimSuccess: () => Promise<void>;
  onInvalidTable: () => void;
}

export function PaymentSection({
  slug,
  token,
  restaurantName,
  settings,
  session,
  upi,
  onClaimSuccess,
  onInvalidTable,
}: PaymentSectionProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  // Fully paid state (matches Screen 3 paid banner).
  if (session.payment_status === "paid") {
    const paidAmount =
      session.paid_paise > 0 ? session.paid_paise : session.bill_paise;
    return (
      <section
        aria-label="Payment complete"
        className="flex items-center gap-3 rounded-lg bg-surface-card p-4 shadow-[0_2px_10px_rgba(31,41,55,0.06)]"
      >
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-success-container text-on-success-container">
          <BadgeCheck className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="flex flex-col">
          <h2 className="font-headline text-title-md text-on-surface">
            All paid. Thank you!
          </h2>
          <p className="text-body-md text-on-surface-variant">
            {paidAmount > 0 ? (
              <>
                <span className="tabular-nums font-semibold text-on-surface">
                  {formatPaise(paidAmount)}
                </span>{" "}
                received.{" "}
              </>
            ) : null}
            Thank you for dining at {restaurantName}.
          </p>
        </div>
      </section>
    );
  }

  // Nothing currently due (e.g. orders are waiting for approval or cancelled).
  if (session.balance_paise <= 0) {
    return null;
  }

  const canPayOnline = Boolean(settings.online_payment_enabled && upi);
  const canPayCounter = settings.counter_payment_enabled;
  const isPending = session.payment_claim === "pending";
  const isRejected = session.payment_claim === "rejected";

  async function handleConfirmClaim() {
    if (claiming) return;
    setClaiming(true);
    setClaimError(null);

    const result = await submitUpiClaim(slug, token);
    setClaiming(false);
    setDialogOpen(false);

    if (result.ok) {
      await onClaimSuccess();
      return;
    }

    if (result.code === "INVALID_TABLE") {
      onInvalidTable();
      return;
    }

    if (result.code === "TOO_MANY_CLAIMS") {
      setClaimError("Please pay at the counter or ask the staff for help.");
      return;
    }

    if (result.code === "RATE_LIMITED") {
      setClaimError("Please wait a moment and try again.");
      return;
    }

    if (result.code === "NOTHING_DUE" || result.code === "NO_OPEN_SESSION") {
      await onClaimSuccess();
      return;
    }

    if (result.code === "ONLINE_PAYMENT_DISABLED") {
      setClaimError(
        "Online UPI payment is turned off right now. Please pay at the counter."
      );
      await onClaimSuccess();
      return;
    }

    if (result.code === "NETWORK_ERROR") {
      setClaimError(
        "Could not connect right now. Please check your internet and try again."
      );
      return;
    }

    setClaimError("Could not send your payment update. Please ask the staff.");
  }

  return (
    <section aria-label="Payment options" className="flex flex-col gap-3">
      <h2 className="font-headline text-title-md text-on-surface">
        Pay Your Bill
      </h2>

      {isPending ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning-container p-4 text-on-warning-container"
        >
          <Clock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            <h3 className="font-headline text-title-md text-on-warning-container">
              Payment sent for verification
            </h3>
            <p className="text-body-md text-on-warning-container">
              The staff will confirm it shortly. You can keep this page open.
            </p>
          </div>
        </div>
      ) : (
        <>
          {isRejected ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning-container p-3 text-on-warning-container"
            >
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <p className="text-body-md text-on-warning-container">
                We could not verify your payment. Please try again or pay at the
                counter.
              </p>
            </div>
          ) : null}

          {claimError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-error/30 bg-error-container p-3 text-on-error-container"
            >
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <p className="text-body-md text-on-error-container">
                {claimError}
              </p>
            </div>
          ) : null}

          {canPayOnline && upi ? (
            <>
              <UpiPayPanel upi={upi} balancePaise={session.balance_paise} />

              <button
                type="button"
                disabled={claiming}
                onClick={() => {
                  setClaimError(null);
                  setDialogOpen(true);
                }}
                className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-outline bg-surface-card px-4 text-label-lg font-semibold text-on-surface shadow-sm transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                {claiming ? (
                  <>
                    <Loader2
                      className="h-5 w-5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Sending…</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2
                      className="h-5 w-5 text-success"
                      aria-hidden="true"
                    />
                    <span className="tabular-nums">
                      I have paid {formatPaise(session.balance_paise)}
                    </span>
                  </>
                )}
              </button>
            </>
          ) : null}

          {canPayCounter ? (
            <div className="flex items-start gap-3 rounded-lg border border-outline bg-surface-card p-4 shadow-[0_2px_10px_rgba(31,41,55,0.06)]">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-surface-container text-on-surface">
                <Store className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5">
                <h3 className="font-headline text-title-md text-on-surface">
                  Pay at the counter
                </h3>
                <p className="text-body-md text-on-surface-variant">
                  Pay at the counter anytime. You can come back to this page by
                  scanning the table QR again.
                </p>
              </div>
            </div>
          ) : null}

          {!canPayOnline && !canPayCounter ? (
            <div className="flex items-start gap-2.5 rounded-lg bg-surface-container p-4 text-on-surface">
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="text-body-md">Please ask the staff to pay.</p>
            </div>
          ) : null}
        </>
      )}

      <ClaimDialog
        open={dialogOpen}
        balancePaise={session.balance_paise}
        loading={claiming}
        onConfirm={() => void handleConfirmClaim()}
        onCancel={() => setDialogOpen(false)}
      />
    </section>
  );
}
