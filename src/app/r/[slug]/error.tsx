"use client";

export default function CustomerError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-error-container text-2xl font-bold text-on-error-container">
        !
      </div>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-md text-on-surface">
          Could not open this page
        </h1>
        <p className="text-body-md text-on-surface-variant">
          Please scan the QR code on your table again.
        </p>
      </div>
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95"
      >
        Try again
      </button>
    </main>
  );
}
