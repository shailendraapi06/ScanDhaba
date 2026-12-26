"use client";

import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/lib/status";

type ChipStatus = "open" | "closed" | OrderStatus;

const STATUS_META: Record<ChipStatus, { label: string; className: string }> = {
  open: {
    label: "Open",
    className: "bg-primary-container text-on-primary-container-admin",
  },
  closed: {
    label: "Closed",
    className: "bg-surface-container text-on-surface-variant",
  },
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

export function StatusChip({
  status,
  className,
}: {
  status: ChipStatus;
  className?: string;
}) {
  const meta = STATUS_META[status] ?? {
    label: status,
    className: "bg-surface-container text-on-surface-variant",
  };

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-label-sm font-semibold whitespace-nowrap",
        meta.className,
        className
      )}
    >
      {meta.label}
    </span>
  );
}
