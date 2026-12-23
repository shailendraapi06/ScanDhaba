"use client";

import { Check, ChefHat, Clock, UtensilsCrossed, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPaise } from "@/lib/money";
import type { PublicSessionOrder } from "@/types/public";

const timeFormatter = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const STATUS_META: Record<
  PublicSessionOrder["status"],
  { label: string; className: string; icon: typeof Clock }
> = {
  pending_approval: {
    label: "Waiting approval",
    className: "bg-warning-container text-on-warning-container",
    icon: Clock,
  },
  new: {
    label: "Received",
    className: "bg-primary-container text-on-primary-container",
    icon: Check,
  },
  preparing: {
    label: "Preparing",
    className: "bg-primary text-on-primary",
    icon: ChefHat,
  },
  served: {
    label: "Served",
    className: "bg-success-container text-on-success-container",
    icon: UtensilsCrossed,
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-surface-container text-on-surface-variant",
    icon: XCircle,
  },
};

interface OrderListProps {
  orders: PublicSessionOrder[];
  changedOrderNos: Set<number>;
}

export function OrderList({ orders, changedOrderNos }: OrderListProps) {
  if (orders.length === 0) return null;

  return (
    <section
      aria-label="Your orders"
      className="flex flex-col gap-3"
    >
      <h2 className="font-headline text-title-md text-on-surface">
        Orders ({orders.length})
      </h2>

      {orders.map((order) => {
        const meta = STATUS_META[order.status];
        const Icon = meta.icon;
        const isCancelled = order.status === "cancelled";
        const isPendingApproval = order.status === "pending_approval";
        const highlighted = changedOrderNos.has(order.order_no);

        return (
          <article
            key={order.order_no}
            className={cn(
              "flex flex-col gap-2.5 rounded-lg bg-surface-card p-4 shadow-[0_2px_10px_rgba(31,41,55,0.06)] transition-shadow duration-300 motion-reduce:transition-none",
              isCancelled && "opacity-65",
              highlighted && "ring-2 ring-primary/60"
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "font-headline text-title-md tabular-nums text-on-surface",
                    isCancelled && "line-through"
                  )}
                >
                  Order #{order.order_no}
                </span>
                <span className="text-body-md tabular-nums text-on-surface-variant">
                  {timeFormatter.format(new Date(order.created_at))}
                </span>
              </div>

              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                  meta.className
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{meta.label}</span>
              </span>
            </div>

            {isPendingApproval ? (
              <p className="rounded-md bg-warning-container/70 px-2.5 py-1.5 text-xs font-semibold text-on-warning-container">
                Not added to your bill yet
              </p>
            ) : null}

            <ul className="flex flex-col gap-1.5 border-t border-outline-subtle pt-2">
              {order.items.map((item, index) => (
                <li key={`${order.order_no}-${index}`} className="flex flex-col">
                  <div
                    className={cn(
                      "flex items-baseline justify-between gap-2 text-body-md text-on-surface",
                      isCancelled && "line-through text-on-surface-variant"
                    )}
                  >
                    <span>
                      {item.name} × {item.quantity}
                    </span>
                    <span className="shrink-0 tabular-nums text-on-surface-variant">
                      {formatPaise(item.unit_price_paise * item.quantity)}
                    </span>
                  </div>
                  {item.note ? (
                    <span className="text-xs text-on-surface-variant">
                      Note: {item.note}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>

            {order.note ? (
              <p className="rounded-sm bg-surface px-2.5 py-1.5 text-xs text-on-surface-variant">
                Cooking note: {order.note}
              </p>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}
