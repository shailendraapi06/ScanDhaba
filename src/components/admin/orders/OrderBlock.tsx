"use client";

import {
  Check,
  ChefHat,
  Clock,
  Loader2,
  StickyNote,
  UtensilsCrossed,
  X,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPaise } from "@/lib/money";
import type { AdminOrderWithItems } from "@/types/adminOrders";

const timeFormatter = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const STATUS_META: Record<
  AdminOrderWithItems["status"],
  { label: string; className: string }
> = {
  pending_approval: {
    label: "Waiting approval",
    className: "bg-warning text-on-warning-admin",
  },
  new: {
    label: "New",
    className: "bg-warning-container text-on-warning-container",
  },
  preparing: {
    label: "Preparing",
    className: "bg-primary-container text-on-primary-container-admin",
  },
  served: {
    label: "Served",
    className: "bg-success-container text-on-success-container",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-surface-container text-on-surface-variant",
  },
};

interface OrderBlockProps {
  order: AdminOrderWithItems;
  busyAction: string | null;
  onStatusChange: (
    order: AdminOrderWithItems,
    newStatus: "new" | "preparing" | "served"
  ) => void;
  onRequestCancel: (order: AdminOrderWithItems) => void;
}

export function OrderBlock({
  order,
  busyAction,
  onStatusChange,
  onRequestCancel,
}: OrderBlockProps) {
  const meta = STATUS_META[order.status];
  const isCancelled = order.status === "cancelled";
  const isFinal = order.status === "served" || order.status === "cancelled";
  const disabled = busyAction !== null;

  const isApproving = busyAction === `order:${order.id}:new`;
  const isStartingPrep = busyAction === `order:${order.id}:preparing`;
  const isMarkingServed = busyAction === `order:${order.id}:served`;
  const isCancelling = busyAction === `order:${order.id}:cancelled`;

  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 rounded-md border border-outline-variant bg-surface-admin p-3",
        isCancelled && "opacity-60"
      )}
    >
      {/* Order header: #no, time, status chip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "text-label-md font-bold tabular-nums text-on-surface",
              isCancelled && "line-through"
            )}
          >
            #{order.order_no}
          </span>
          <span className="text-label-sm tabular-nums text-on-surface-variant">
            {timeFormatter.format(new Date(order.created_at))}
          </span>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label-sm font-semibold",
            meta.className
          )}
        >
          {order.status === "pending_approval" || order.status === "new" ? (
            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          ) : order.status === "cancelled" ? (
            <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          ) : order.status === "served" ? (
            <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
          ) : null}
          <span>{meta.label}</span>
        </span>
      </div>

      {/* Items */}
      <ul className="flex flex-col gap-1.5">
        {order.items.map((item) => (
          <li key={item.id} className="flex flex-col gap-0.5">
            <div
              className={cn(
                "flex items-baseline justify-between gap-2 text-body-md text-on-surface",
                isCancelled && "line-through text-on-surface-variant"
              )}
            >
              <span>
                <span className="font-semibold tabular-nums">
                  {item.quantity} ×
                </span>{" "}
                {item.name_snapshot}
              </span>
              <span className="shrink-0 text-body-sm tabular-nums text-on-surface-variant">
                {formatPaise(item.unit_price_paise * item.quantity)}
              </span>
            </div>
            {item.note ? (
              <p className="pl-5 text-label-sm text-on-warning-container">
                Note: {item.note}
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      {/* Order-level note */}
      {order.note ? (
        <div className="flex items-start gap-1.5 rounded-sm bg-warning-container/60 px-2.5 py-1.5 text-label-sm text-on-warning-container">
          <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{order.note}</span>
        </div>
      ) : null}

      {/* Next-step action buttons */}
      {!isFinal ? (
        <div className="flex flex-col gap-1.5 pt-1">
          {order.status === "pending_approval" ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onStatusChange(order, "new")}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-label-md font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isApproving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Approve</span>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onRequestCancel(order)}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md border border-error/40 bg-surface-card px-3 text-label-md font-semibold text-on-error-container transition-colors hover:bg-error-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isCancelling ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <X className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Reject</span>
              </button>
            </div>
          ) : order.status === "new" ? (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onStatusChange(order, "preparing")}
                className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 text-label-md font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isStartingPrep ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ChefHat className="h-5 w-5" aria-hidden="true" />
                )}
                <span>Start Preparing</span>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onRequestCancel(order)}
                aria-label={`Cancel order #${order.order_no}`}
                className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-3 text-label-sm font-semibold text-on-error-container hover:bg-error-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isCancelling ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <span>Cancel</span>
                )}
              </button>
            </div>
          ) : order.status === "preparing" ? (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onStatusChange(order, "served")}
                className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 text-label-md font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isMarkingServed ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
                )}
                <span>Mark Served</span>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onRequestCancel(order)}
                aria-label={`Cancel order #${order.order_no}`}
                className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-3 text-label-sm font-semibold text-on-error-container hover:bg-error-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isCancelling ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <span>Cancel</span>
                )}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
