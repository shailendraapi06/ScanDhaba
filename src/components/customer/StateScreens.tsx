"use client";

import { AlertTriangle, QrCode, RefreshCw, UtensilsCrossed, WifiOff } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function MissingTokenState() {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
        <QrCode className="h-8 w-8" aria-hidden="true" />
      </div>
      <h1 className="font-headline text-headline-md text-on-surface">
        Please scan the QR code on your table
      </h1>
      <p className="max-w-xs text-body-md text-on-surface-variant">
        Point your phone camera at the QR card on your table to open the menu
        and place an order.
      </p>
    </main>
  );
}

export function InvalidTableState() {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-error-container text-on-error-container">
        <AlertTriangle className="h-8 w-8" aria-hidden="true" />
      </div>
      <h1 className="font-headline text-headline-md text-on-surface">
        This QR code is not valid
      </h1>
      <p className="max-w-xs text-body-md text-on-surface-variant">
        Please scan the QR code on your table again or ask the staff.
      </p>
    </main>
  );
}

export function MenuErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-error-container text-on-error-container">
        <WifiOff className="h-8 w-8" aria-hidden="true" />
      </div>
      <h1 className="font-headline text-headline-md text-on-surface">
        Could not open menu
      </h1>
      <p className="max-w-xs text-body-md text-on-surface-variant">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm"
      >
        <RefreshCw className="h-5 w-5" aria-hidden="true" />
        <span>Retry</span>
      </button>
    </main>
  );
}

export function MenuEmptyState() {
  return (
    <section className="flex flex-col items-center justify-center gap-3 rounded-lg bg-surface-card p-8 text-center shadow-[0_2px_10px_rgba(31,41,55,0.06)]">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-container text-on-surface-variant">
        <UtensilsCrossed className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="font-headline text-title-md text-on-surface">
        The menu is not ready yet
      </h2>
      <p className="max-w-xs text-body-md text-on-surface-variant">
        Please check back in a moment or ask the staff.
      </p>
    </section>
  );
}

export function NoSearchResultsState({ onClear }: { onClear: () => void }) {
  return (
    <section className="flex flex-col items-center justify-center gap-3 rounded-lg bg-surface-card p-8 text-center shadow-[0_2px_10px_rgba(31,41,55,0.06)]">
      <h2 className="font-headline text-title-md text-on-surface">
        No matching dishes
      </h2>
      <p className="text-body-md text-on-surface-variant">
        Try searching for something else.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline bg-surface-card px-5 text-label-md font-semibold text-on-surface"
      >
        Clear search
      </button>
    </section>
  );
}

export function MenuSkeleton() {
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col bg-surface px-4 pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-10 w-10 rounded-md" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3.5 w-24" />
          </div>
        </div>
        <Skeleton className="h-8 w-20 rounded-full" />
      </div>

      <Skeleton className="mt-3 h-12 w-full rounded-md" />

      <div className="mt-3 flex gap-2 overflow-hidden">
        <Skeleton className="h-12 w-16 shrink-0 rounded-full" />
        <Skeleton className="h-12 w-24 shrink-0 rounded-full" />
        <Skeleton className="h-12 w-28 shrink-0 rounded-full" />
        <Skeleton className="h-12 w-20 shrink-0 rounded-full" />
      </div>

      <div className="mt-5 flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="grid grid-cols-[1fr_100px] items-center gap-3 rounded-lg bg-surface-card p-3 shadow-[0_2px_10px_rgba(31,41,55,0.06)]"
          >
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3.5 w-full" />
              <div className="flex items-center justify-between pt-1">
                <Skeleton className="h-5 w-14" />
                <Skeleton className="h-12 w-24 rounded-md" />
              </div>
            </div>
            <Skeleton className="h-[100px] w-[100px] rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
