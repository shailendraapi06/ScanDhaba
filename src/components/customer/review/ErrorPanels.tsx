"use client";

import Link from "next/link";
import { AlertCircle, AlertTriangle, ShoppingBag, WifiOff } from "lucide-react";
import { customerMenuHref, customerStatusHref } from "@/lib/customer/links";

export function EmptyCartReviewState({
  slug,
  token,
  tableLabel,
}: {
  slug: string;
  token: string;
  tableLabel: string;
}) {
  return (
    <section className="my-auto flex flex-col items-center gap-4 rounded-lg bg-surface-card p-6 text-center shadow-[0_2px_10px_rgba(31,41,55,0.06)]">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
        <ShoppingBag className="h-8 w-8" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-md text-on-surface">
          Your cart is empty
        </h2>
        <p className="text-body-md text-on-surface-variant">
          Add something tasty from the menu to place an order for {tableLabel}.
        </p>
      </div>
      <Link
        href={customerMenuHref(slug, token)}
        className="inline-flex min-h-[48px] items-center justify-center rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm"
      >
        Browse Menu
      </Link>
    </section>
  );
}

export function ChangedItemsBanner({
  message,
  removedNames,
  onDismiss,
}: {
  message: string;
  removedNames: string[];
  onDismiss: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-lg border border-warning/40 bg-warning-container p-3.5 text-on-warning-container"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="flex-1 text-body-md">
          <p className="font-semibold">{message}</p>
          {removedNames.length > 0 ? (
            <ul className="mt-1 list-disc pl-5 text-sm">
              {removedNames.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="min-h-[40px] self-end rounded-md bg-surface-card px-4 text-label-md font-semibold text-on-surface"
      >
        OK
      </button>
    </div>
  );
}

export function UnavailableItemsPanel({
  names,
  onRemoveAndContinue,
}: {
  names: string[];
  onRemoveAndContinue: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-error/30 bg-error-container p-4 text-on-error-container"
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="flex-1 text-body-md">
          <p className="font-semibold">
            Some dishes are no longer available right now:
          </p>
          {names.length > 0 ? (
            <ul className="mt-1 list-disc pl-5 text-sm">
              {names.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        onClick={onRemoveAndContinue}
        className="min-h-[48px] w-full cursor-pointer rounded-md bg-error px-4 text-label-md font-semibold text-on-error"
      >
        Remove and continue
      </button>
    </div>
  );
}

export function NetworkUnknownOutcomePanel({
  slug,
  token,
  onTryAgain,
}: {
  slug: string;
  token: string;
  onTryAgain: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-warning/50 bg-warning-container p-4 text-on-warning-container"
    >
      <div className="flex items-start gap-2">
        <WifiOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <p className="flex-1 text-body-md font-medium">
          We could not confirm your order. Please check with the staff or open
          your order status before trying again.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Link
          href={customerStatusHref(slug, token)}
          className="inline-flex min-h-[48px] items-center justify-center rounded-md bg-charcoal px-4 text-label-md font-semibold text-on-charcoal"
        >
          View order status
        </Link>
        <button
          type="button"
          onClick={onTryAgain}
          className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline bg-surface-card px-4 text-label-md font-semibold text-on-surface"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

export function GenericErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-error/30 bg-error-container p-3.5 text-body-md font-medium text-on-error-container"
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
