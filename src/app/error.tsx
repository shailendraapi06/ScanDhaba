"use client";

import Link from "next/link";

export default function RootError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-error-container text-2xl font-bold text-on-error-container">
        !
      </div>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-md text-on-surface">
          Something went wrong
        </h1>
        <p className="text-body-md text-on-surface-variant">
          Please try again. If you are at a restaurant table, please scan the QR
          code on your table again.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center justify-center rounded-md border border-outline bg-surface-card px-6 text-label-lg font-semibold text-on-surface transition-colors hover:bg-surface-container"
        >
          Go home
        </Link>
      </div>
    </main>
  );
}
