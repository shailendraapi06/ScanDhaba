"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, ReceiptText, StickyNote } from "lucide-react";
import { getBillDetail } from "@/app/admin/(panel)/actions";
import { formatPaise } from "@/lib/money";
import { formatBillDateTimeIst } from "@/lib/timezone";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { BillDialog } from "@/components/bill/BillDialog";
import { PaymentBadge } from "@/components/admin/history/PaymentBadge";
import { StatusChip } from "@/components/admin/history/StatusChip";
import type { AdminBillDetail, AdminBillPayment } from "@/types/bill";

const PAYMENT_METHOD_LABELS: Record<AdminBillPayment["method"], string> = {
  cash: "Cash",
  upi_counter: "UPI at counter",
  upi_online: "UPI online",
};

const PAYMENT_STATUS_LABELS: Record<AdminBillPayment["status"], string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  rejected: "Rejected",
};

interface BillDrawerProps {
  sessionId: string | null;
  onClose: () => void;
}

/**
 * Right-side drawer (desktop) / bottom sheet (phone) showing full bill detail
 * from the M14 getBillDetail server action, with a button to open BillDialog
 * for Print / PDF / JPG. Never displays customer name or phone.
 */
export function BillDrawer({ sessionId, onClose }: BillDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminBillDetail | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const reqIdRef = useRef(0);

  async function fetchDetail(targetId: string) {
    const reqId = reqIdRef.current + 1;
    reqIdRef.current = reqId;
    setLoading(true);
    setError(null);
    setDetail(null);

    try {
      const result = await getBillDetail(targetId);
      if (reqIdRef.current !== reqId) return;

      if (!result.ok) {
        setError(result.message);
        return;
      }
      setDetail(result.data);
    } catch {
      if (reqIdRef.current !== reqId) return;
      setError("Could not load this bill right now. Please try again.");
    } finally {
      if (reqIdRef.current === reqId) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!sessionId) {
      reqIdRef.current += 1;
      const timer = window.setTimeout(() => {
        setDetail(null);
        setError(null);
        setLoading(false);
        setDialogOpen(false);
      }, 0);
      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => {
      void fetchDetail(sessionId);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [sessionId]);

  const open = sessionId !== null;

  return (
    <>
      <ResponsiveSheet
        open={open}
        onClose={onClose}
        title={detail ? `Bill ${detail.label}` : "Bill Details"}
        description={
          detail
            ? `${detail.table_label} · Opened ${formatBillDateTimeIst(detail.opened_at)}`
            : undefined
        }
        className="lg:max-w-lg"
        footer={
          detail ? (
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-charcoal px-4 text-label-md font-semibold text-on-charcoal transition-opacity hover:opacity-90"
            >
              <ReceiptText className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Print / PDF / JPG</span>
            </button>
          ) : undefined
        }
      >
        {loading ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-center">
            <Loader2
              className="h-7 w-7 animate-spin text-primary-text"
              aria-hidden="true"
            />
            <p className="text-body-sm text-on-surface-variant">
              Loading bill details…
            </p>
          </div>
        ) : error ? (
          <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 text-center">
            <p className="text-body-md font-medium text-error">{error}</p>
            {sessionId ? (
              <button
                type="button"
                onClick={() => void fetchDetail(sessionId)}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-5 text-label-md font-semibold text-on-surface hover:bg-surface-container"
              >
                Retry
              </button>
            ) : null}
          </div>
        ) : detail ? (
          <div className="flex flex-col gap-5">
            {/* Session metadata */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-outline-variant bg-surface p-3">
              <div className="flex flex-col gap-1 text-body-sm">
                <div className="flex items-center gap-2">
                  <StatusChip status={detail.status} />
                  <PaymentBadge status={detail.totals.payment_status} />
                </div>
                {detail.closed_at ? (
                  <p className="text-label-sm tabular-nums text-on-surface-variant">
                    Closed: {formatBillDateTimeIst(detail.closed_at)}
                  </p>
                ) : (
                  <p className="text-label-sm text-on-surface-variant">
                    Still open
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-label-sm text-on-surface-variant">Total</p>
                <p className="text-headline-md font-bold tabular-nums text-on-surface">
                  {formatPaise(detail.totals.bill_paise)}
                </p>
              </div>
            </div>

            {/* Orders list (ALL orders including cancelled / pending_approval) */}
            <section className="flex flex-col gap-2.5">
              <h3 className="text-title-md font-bold text-on-surface">
                Orders ({detail.orders.length})
              </h3>
              {detail.orders.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">
                  No orders on this bill.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {detail.orders.map((order) => (
                    <div
                      key={order.order_no}
                      className="flex flex-col gap-2 rounded-md border border-outline-variant bg-surface-card p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-body-sm font-bold tabular-nums text-on-surface">
                            Order #{order.order_no}
                          </span>
                          <StatusChip status={order.status} />
                        </div>
                        <span className="text-body-sm font-semibold tabular-nums text-on-surface">
                          {formatPaise(order.total_paise)}
                        </span>
                      </div>

                      <p className="text-label-sm tabular-nums text-on-surface-variant">
                        {formatBillDateTimeIst(order.created_at)}
                      </p>

                      {order.note ? (
                        <p className="flex items-start gap-1.5 rounded-sm bg-warning-container/60 px-2 py-1 text-label-sm text-on-warning-container">
                          <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="break-words">{order.note}</span>
                        </p>
                      ) : null}

                      <ul className="flex flex-col gap-1 border-t border-outline-subtle pt-2 text-body-sm">
                        {order.items.map((item, idx) => (
                          <li
                            key={`${order.order_no}-${item.name}-${idx}`}
                            className="flex flex-col gap-0.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="break-words text-on-surface">
                                {item.quantity}x {item.name}
                              </span>
                              <span className="shrink-0 tabular-nums text-on-surface-variant">
                                {formatPaise(item.quantity * item.unit_price_paise)}
                              </span>
                            </div>
                            {item.note ? (
                              <span className="pl-4 text-label-sm text-on-surface-variant">
                                Note: {item.note}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Payments list */}
            <section className="flex flex-col gap-2">
              <h3 className="text-title-md font-bold text-on-surface">
                Payments ({detail.payments.length})
              </h3>
              {detail.payments.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">
                  No payments recorded.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-outline-subtle rounded-md border border-outline-variant bg-surface-card">
                  {detail.payments.map((payment, idx) => (
                    <div
                      key={`${payment.created_at}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 text-body-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-on-surface">
                          {PAYMENT_METHOD_LABELS[payment.method] ?? payment.method}
                          <span className="ml-2 text-label-sm font-medium text-on-surface-variant">
                            {PAYMENT_STATUS_LABELS[payment.status] ?? payment.status}
                          </span>
                        </p>
                        <p className="text-label-sm tabular-nums text-on-surface-variant">
                          {formatBillDateTimeIst(payment.confirmed_at ?? payment.created_at)}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums text-on-surface">
                        {formatPaise(payment.amount_paise)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Totals breakdown */}
            <section className="flex flex-col gap-1.5 rounded-md border border-outline-variant bg-surface p-3 text-body-sm">
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant">Subtotal</span>
                <span className="tabular-nums text-on-surface">
                  {formatPaise(detail.totals.subtotal_paise)}
                </span>
              </div>
              {detail.totals.service_paise > 0 ? (
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Service charge</span>
                  <span className="tabular-nums text-on-surface">
                    {formatPaise(detail.totals.service_paise)}
                  </span>
                </div>
              ) : null}
              {detail.totals.tax_paise > 0 ? (
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Tax</span>
                  <span className="tabular-nums text-on-surface">
                    {formatPaise(detail.totals.tax_paise)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between border-t border-outline-variant pt-1.5 font-bold text-on-surface">
                <span>Bill total</span>
                <span className="tabular-nums">
                  {formatPaise(detail.totals.bill_paise)}
                </span>
              </div>
              <div className="flex items-center justify-between text-on-surface-variant">
                <span>Paid (Cash / UPI)</span>
                <span className="tabular-nums">
                  {formatPaise(detail.totals.paid_paise)} ({formatPaise(detail.totals.cash_paise)} / {formatPaise(detail.totals.upi_paise)})
                </span>
              </div>
              <div className="flex items-center justify-between font-semibold text-on-surface">
                <span>Balance due</span>
                <span className="tabular-nums">
                  {formatPaise(detail.totals.balance_paise)}
                </span>
              </div>
            </section>
          </div>
        ) : null}
      </ResponsiveSheet>

      <BillDialog
        open={dialogOpen && detail !== null}
        bill={detail}
        onClose={() => setDialogOpen(false)}
      />
    </>
  );
}
