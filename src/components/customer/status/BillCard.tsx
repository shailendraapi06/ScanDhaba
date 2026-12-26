"use client";

import { Download } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { PaymentBadge } from "@/components/customer/status/PaymentBadge";
import type { PublicActiveSession } from "@/types/public";

interface BillCardProps {
  session: PublicActiveSession;
  paymentHighlighted?: boolean;
  onDownloadBill?: () => void;
}

export function BillCard({
  session,
  paymentHighlighted = false,
  onDownloadBill,
}: BillCardProps) {
  // Only orders that count toward the bill (not cancelled, not pending_approval).
  const counted = session.orders.filter(
    (o) => o.status !== "cancelled" && o.status !== "pending_approval"
  );

  const subtotalPaise = counted.reduce((sum, o) => sum + o.subtotal_paise, 0);
  const servicePaise = counted.reduce((sum, o) => sum + o.service_paise, 0);
  const taxPaise = counted.reduce((sum, o) => sum + o.tax_paise, 0);

  return (
    <section
      aria-label="Running bill"
      className="flex flex-col gap-3 rounded-lg bg-surface-card p-4 shadow-[0_2px_10px_rgba(31,41,55,0.06)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-on-surface">
          Running Bill
        </h2>
        <PaymentBadge
          paymentStatus={session.payment_status}
          balancePaise={session.balance_paise}
          paidMethods={session.paid_methods}
          highlighted={paymentHighlighted}
        />
      </div>

      <div className="flex flex-col gap-1.5 border-t border-outline-subtle pt-3">
        <div className="flex items-center justify-between">
          <span className="text-body-md text-on-surface-variant">Subtotal</span>
          <span className="text-body-md tabular-nums text-on-surface">
            {formatPaise(subtotalPaise)}
          </span>
        </div>

        {servicePaise > 0 ? (
          <div className="flex items-center justify-between">
            <span className="text-body-md text-on-surface-variant">
              Service charge
            </span>
            <span className="text-body-md tabular-nums text-on-surface">
              {formatPaise(servicePaise)}
            </span>
          </div>
        ) : null}

        {taxPaise > 0 ? (
          <div className="flex items-center justify-between">
            <span className="text-body-md text-on-surface-variant">Tax</span>
            <span className="text-body-md tabular-nums text-on-surface">
              {formatPaise(taxPaise)}
            </span>
          </div>
        ) : null}

        <div className="flex items-center justify-between border-t border-outline-subtle pt-2">
          <span className="font-headline text-title-md text-on-surface">
            Total
          </span>
          <span className="font-headline text-headline-md tabular-nums text-on-surface">
            {formatPaise(session.bill_paise)}
          </span>
        </div>

        {session.paid_paise > 0 ? (
          <>
            <div className="flex items-center justify-between pt-1">
              <span className="text-body-md text-on-surface-variant">
                Paid so far
              </span>
              <span className="text-body-md font-semibold tabular-nums text-on-success-container">
                {formatPaise(session.paid_paise)}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-body-md font-semibold text-on-surface">
                Balance due
              </span>
              <span className="font-headline text-title-md tabular-nums text-primary-text">
                {formatPaise(session.balance_paise)}
              </span>
            </div>
          </>
        ) : null}
      </div>

      {onDownloadBill && session.payment_status === "paid" ? (
        <button
          type="button"
          onClick={onDownloadBill}
          className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card px-4 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Download bill</span>
        </button>
      ) : null}
    </section>
  );
}
