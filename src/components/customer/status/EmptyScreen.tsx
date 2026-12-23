"use client";

import Link from "next/link";
import { UtensilsCrossed } from "lucide-react";

interface EmptyScreenProps {
  restaurantName: string;
  tableLabel: string;
  menuHref: string;
}

export function EmptyScreen({
  restaurantName,
  tableLabel,
  menuHref,
}: EmptyScreenProps) {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-container text-on-surface-variant">
        <UtensilsCrossed className="h-8 w-8" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-headline text-headline-md text-on-surface">
          No active order for this table yet
        </h1>
        <p className="text-body-md text-on-surface-variant">
          {restaurantName} · {tableLabel}
        </p>
      </div>
      <Link
        href={menuHref}
        className="mt-1 inline-flex min-h-[52px] items-center justify-center rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95"
      >
        Browse menu
      </Link>
    </main>
  );
}
