"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { customerMenuHref } from "@/lib/customer/links";
import { getStoredToken, saveStoredToken } from "@/lib/customer/token";
import {
  loadPlacedOrderSnapshot,
  type PlacedOrderSnapshot,
} from "@/lib/customer/orderResult";

/**
 * Temporary confirmation stub for Module M7.
 * TODO (M9): Replace with the real Screen 3 (Order status polling, bill & UPI payment).
 */
export function StatusStub({ slug }: { slug: string }) {
  const searchParams = useSearchParams();
  const urlToken = searchParams.get("t")?.trim() ?? "";

  const [token, setToken] = useState<string | null>(urlToken || null);
  const [snapshot, setSnapshot] = useState<PlacedOrderSnapshot | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let activeToken: string | null = urlToken || null;
    if (urlToken) {
      saveStoredToken(slug, urlToken);
    } else {
      activeToken = getStoredToken(slug);
    }
    const loaded = loadPlacedOrderSnapshot(slug);
    const timer = window.setTimeout(() => {
      setToken(activeToken);
      setSnapshot(loaded);
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug, urlToken]);

  if (!ready) {
    return (
      <main className="mx-auto flex min-h-[100dvh] max-w-[480px] items-center justify-center bg-surface px-6">
        <p className="text-body-md text-on-surface-variant">Loading order…</p>
      </main>
    );
  }

  return (
    <main className="customer-app mx-auto flex min-h-[100dvh] max-w-[480px] flex-col items-center justify-center gap-5 bg-surface px-6 text-center">
      {snapshot ? (
        <>
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success-container text-on-success-container">
            {snapshot.status === "pending_approval" ? (
              <Clock className="h-8 w-8" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Order #{snapshot.order_no} placed
            </h1>
            <p className="font-headline text-headline-md tabular-nums text-primary-text">
              {formatPaise(snapshot.total_paise)}
            </p>
            {snapshot.status === "pending_approval" ? (
              <p className="mt-1 rounded-md bg-warning-container px-3.5 py-2 text-body-md font-medium text-on-warning-container">
                Waiting for staff approval before sending to the kitchen.
              </p>
            ) : (
              <p className="text-body-md text-on-surface-variant">
                Your order has been received by the kitchen.
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-2">
          <h1 className="font-headline text-headline-md text-on-surface">
            Order Status &amp; Pay
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Live order tracking and payment will be ready in Module M9.
          </p>
        </div>
      )}

      <Link
        href={customerMenuHref(slug, token)}
        className="inline-flex min-h-[48px] items-center justify-center rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm"
      >
        Back to menu
      </Link>
    </main>
  );
}
