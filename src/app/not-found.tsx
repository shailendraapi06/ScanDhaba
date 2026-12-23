import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-2xl font-bold text-on-primary shadow-sm">
        S
      </div>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-md text-on-surface">
          Page not found
        </h1>
        <p className="text-body-md text-on-surface-variant">
          We could not find this page. If you are ordering at a table, please
          scan the QR code on your table again.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex min-h-[48px] items-center justify-center rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95"
      >
        Go home
      </Link>
    </main>
  );
}
