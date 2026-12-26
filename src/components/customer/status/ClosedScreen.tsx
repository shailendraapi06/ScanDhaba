"use client";

import Link from "next/link";
import { CheckCircle2, Download } from "lucide-react";

interface ClosedScreenProps {
  restaurantName: string;
  menuHref: string;
  onDownloadBill?: () => void;
}

export function ClosedScreen({
  restaurantName,
  menuHref,
  onDownloadBill,
}: ClosedScreenProps) {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success-container text-on-success-container">
        <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-md text-on-surface">
          Thank you! Your table has been closed. Visit us again.
        </h1>
        <p className="text-body-md text-on-surface-variant">
          We hope you enjoyed your meal at {restaurantName}.
        </p>
      </div>
      <div className="mt-1 flex w-full max-w-[260px] flex-col gap-2.5">
        {onDownloadBill ? (
          <button
            type="button"
            onClick={onDownloadBill}
            className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-outline-admin bg-surface-card px-6 text-label-md font-semibold text-on-surface transition-colors hover:bg-surface-container"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Download bill</span>
          </button>
        ) : null}
        <Link
          href={menuHref}
          className="inline-flex min-h-[52px] w-full items-center justify-center rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95"
        >
          View menu
        </Link>
      </div>
    </main>
  );
}
