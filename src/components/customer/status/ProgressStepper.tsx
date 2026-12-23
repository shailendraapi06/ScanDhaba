"use client";

import {
  Check,
  ChefHat,
  Clock,
  UtensilsCrossed,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PublicSessionOrder } from "@/types/public";

interface ProgressStepperProps {
  orders: PublicSessionOrder[];
  highlighted?: boolean;
}

export function ProgressStepper({
  orders,
  highlighted = false,
}: ProgressStepperProps) {
  if (orders.length === 0) return null;

  // Pick newest non-cancelled order; if all are cancelled, show calm cancelled notice.
  const nonCancelled = orders.filter((o) => o.status !== "cancelled");
  const latest = nonCancelled[nonCancelled.length - 1] ?? null;

  if (!latest) {
    return (
      <section
        aria-label="Order progress"
        className="flex items-center gap-3 rounded-lg bg-surface-card p-4 shadow-[0_2px_10px_rgba(31,41,55,0.06)]"
      >
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface-variant">
          <XCircle className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-headline text-title-md text-on-surface">
            Cancelled by the restaurant
          </h2>
          <p className="text-body-md text-on-surface-variant">
            Please ask the staff if you have any questions.
          </p>
        </div>
      </section>
    );
  }

  const showApprovalStep = latest.status === "pending_approval";

  const heading =
    latest.status === "pending_approval"
      ? "Waiting for staff approval"
      : latest.status === "new"
        ? "Order received"
        : latest.status === "preparing"
          ? "Preparing your food"
          : "Order served";

  const steps = showApprovalStep
    ? [
        { key: "approval", label: "Waiting approval", icon: Clock, state: "active" as const },
        { key: "new", label: "Received", icon: Check, state: "upcoming" as const },
        { key: "preparing", label: "Preparing", icon: ChefHat, state: "upcoming" as const },
        { key: "served", label: "Served", icon: UtensilsCrossed, state: "upcoming" as const },
      ]
    : [
        {
          key: "new",
          label: "Received",
          icon: Check,
          state:
            latest.status === "new" ? ("active" as const) : ("done" as const),
        },
        {
          key: "preparing",
          label: "Preparing",
          icon: ChefHat,
          state:
            latest.status === "preparing"
              ? ("active" as const)
              : latest.status === "served"
                ? ("done" as const)
                : ("upcoming" as const),
        },
        {
          key: "served",
          label: "Served",
          icon: UtensilsCrossed,
          state:
            latest.status === "served" ? ("done" as const) : ("upcoming" as const),
        },
      ];

  return (
    <section
      aria-label="Order progress"
      className={cn(
        "flex flex-col gap-4 rounded-lg bg-surface-card p-4 shadow-[0_2px_10px_rgba(31,41,55,0.06)] transition-shadow duration-300 motion-reduce:transition-none",
        highlighted && "ring-2 ring-primary/60"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-on-surface">
          {heading}
        </h2>
        <span className="text-label-md font-semibold tabular-nums text-primary-text">
          Order #{latest.order_no}
        </span>
      </div>

      <ol
        className={cn(
          "grid items-start gap-1",
          showApprovalStep ? "grid-cols-4" : "grid-cols-3"
        )}
      >
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <li
              key={step.key}
              className="flex flex-col items-center gap-1.5 text-center"
            >
              <span
                className={cn(
                  "inline-flex h-10 w-10 items-center justify-center rounded-full",
                  step.state === "done" &&
                    "bg-success-container text-on-success-container",
                  step.state === "active" &&
                    "bg-primary text-on-primary shadow-sm",
                  step.state === "upcoming" &&
                    "bg-surface-container text-on-surface-variant"
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span
                className={cn(
                  "text-xs leading-tight",
                  step.state === "upcoming"
                    ? "text-on-surface-variant"
                    : "font-semibold text-on-surface"
                )}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
