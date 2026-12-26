"use client";

import { BellRing, CheckCheck, Clock, CreditCard, ReceiptText } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPaise } from "@/lib/money";
import { PaymentBadge } from "@/components/admin/orders/PaymentBadge";
import { PendingPaymentChip } from "@/components/admin/orders/PendingPaymentChip";
import { OrderBlock } from "@/components/admin/orders/OrderBlock";
import type {
  AdminOrderWithItems,
  AdminTableCardData,
} from "@/types/adminOrders";

function formatOpenedAgo(openedAtIso: string, nowMs: number): {
  label: string;
  isLongOpen: boolean;
} {
  const openedMs = new Date(openedAtIso).getTime();
  const diffMinutes = Math.max(0, Math.floor((nowMs - openedMs) / 60000));
  const isLongOpen = diffMinutes >= 240;

  if (diffMinutes < 1) {
    return { label: "opened just now", isLongOpen };
  }
  if (diffMinutes < 60) {
    return { label: `opened ${diffMinutes} min ago`, isLongOpen };
  }
  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  return {
    label: mins > 0 ? `opened ${hours}h ${mins}m ago` : `opened ${hours}h ago`,
    isLongOpen,
  };
}

interface TableCardProps {
  card: AdminTableCardData;
  nowMs: number;
  busyAction: string | null;
  onOrderStatusChange: (
    order: AdminOrderWithItems,
    newStatus: "new" | "preparing" | "served"
  ) => void;
  onRequestCancelOrder: (order: AdminOrderWithItems) => void;
  onResolvePayment: (paymentId: string, action: "confirm" | "reject") => void;
  onOpenMarkPaid: (card: AdminTableCardData) => void;
  onOpenCloseTable: (card: AdminTableCardData) => void;
  onOpenBill?: (card: AdminTableCardData) => void;
}

export function TableCard({
  card,
  nowMs,
  busyAction,
  onOrderStatusChange,
  onRequestCancelOrder,
  onResolvePayment,
  onOpenMarkPaid,
  onOpenCloseTable,
  onOpenBill,
}: TableCardProps) {
  const { label: openedAgo, isLongOpen } = formatOpenedAgo(
    card.session.opened_at,
    nowMs
  );
  const hasNewHighlight = card.hasNewOrder || card.hasPendingApproval;
  const showMarkPaid = card.summary.balance_paise > 0;
  const contactText = [card.session.customer_name, card.session.customer_phone]
    .filter(Boolean)
    .join(" · ");

  return (
    <article
      className={cn(
        "flex flex-col justify-between gap-4 rounded-lg bg-surface-card p-4 shadow-sm lg:p-5",
        hasNewHighlight
          ? "border-2 border-warning"
          : "border border-outline-variant"
      )}
    >
      <div className="flex flex-col gap-3">
        {/* Header */}
        <header className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-headline-lg font-bold text-on-surface">
                {card.tableLabel}
              </h2>
              {hasNewHighlight ? (
                <span className="inline-flex animate-pulse items-center gap-1 rounded-full bg-warning px-2.5 py-0.5 text-label-sm font-semibold text-on-warning-admin motion-reduce:animate-none">
                  <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{card.hasNewOrder ? "NEW" : "APPROVE"}</span>
                </span>
              ) : null}
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-body-sm tabular-nums text-on-surface-variant">
              <span>{openedAgo}</span>
              {isLongOpen ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2 py-0.5 text-label-sm font-semibold text-on-surface-variant">
                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Open for 4h+</span>
                </span>
              ) : null}
            </div>

            {contactText ? (
              <p className="mt-0.5 truncate text-label-sm text-on-surface-variant">
                {contactText}
              </p>
            ) : null}
          </div>

          <PaymentBadge summary={card.summary} payments={card.payments} />
        </header>

        {/* Pending customer UPI payment claims */}
        {card.pendingPayments.map((payment) => (
          <PendingPaymentChip
            key={payment.id}
            payment={payment}
            busyAction={busyAction}
            onResolve={onResolvePayment}
          />
        ))}

        {/* Orders grouped chronologically */}
        <div className="flex flex-col gap-2.5">
          {card.orders.map((order) => (
            <OrderBlock
              key={order.id}
              order={order}
              busyAction={busyAction}
              onStatusChange={onOrderStatusChange}
              onRequestCancel={onRequestCancelOrder}
            />
          ))}
        </div>
      </div>

      {/* Footer: Total Bill + Mark Paid + Close Table */}
      <footer className="flex flex-col gap-2.5 border-t border-outline-variant pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-body-md font-medium text-on-surface-variant">
            Total Bill
          </span>
          <span className="text-display-lg-mobile font-bold tabular-nums text-on-surface lg:text-display-lg">
            {formatPaise(card.summary.bill_paise)}
          </span>
        </div>

        {showMarkPaid ? (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => onOpenMarkPaid(card)}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card text-label-lg font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-60"
          >
            <CreditCard className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Mark as Paid</span>
          </button>
        ) : null}

        {onOpenBill ? (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => onOpenBill(card)}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card text-label-lg font-semibold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ReceiptText className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Bill</span>
          </button>
        ) : null}

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => onOpenCloseTable(card)}
          className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-charcoal text-label-lg font-semibold text-on-charcoal transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <CheckCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Close Table</span>
        </button>
      </footer>
    </article>
  );
}
