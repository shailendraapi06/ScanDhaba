"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Plus,
  UtensilsCrossed,
  WifiOff,
  X,
} from "lucide-react";
import {
  getStoredToken,
  saveStoredToken,
} from "@/lib/customer/token";
import {
  customerMenuHref,
  customerStatusHref,
} from "@/lib/customer/links";
import { consumeJustPlacedOrder } from "@/lib/customer/orderResult";
import { useSession } from "@/lib/customer/useSession";
import { useCart } from "@/components/customer/CartProvider";
import { Skeleton } from "@/components/ui/skeleton";
import {
  InvalidTableState,
  MenuErrorState,
  MissingTokenState,
} from "@/components/customer/StateScreens";
import { mergeBillLines } from "@/lib/bill/format";
import { BillDialog } from "@/components/bill/BillDialog";
import { ProgressStepper } from "@/components/customer/status/ProgressStepper";
import { OrderList } from "@/components/customer/status/OrderList";
import { BillCard } from "@/components/customer/status/BillCard";
import { PaymentSection } from "@/components/customer/status/PaymentSection";
import { EmptyScreen } from "@/components/customer/status/EmptyScreen";
import { ClosedScreen } from "@/components/customer/status/ClosedScreen";
import type { BillData } from "@/types/bill";
import type { OrderStatus, PaymentState } from "@/lib/status";

function StatusSkeleton() {
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col gap-4 bg-surface px-4 pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3.5 w-24" />
          </div>
        </div>
        <Skeleton className="h-8 w-20 rounded-full" />
      </div>
      <Skeleton className="h-32 w-full rounded-lg" />
      <Skeleton className="h-44 w-full rounded-lg" />
      <Skeleton className="h-36 w-full rounded-lg" />
      <Skeleton className="h-28 w-full rounded-lg" />
    </div>
  );
}

export function StatusScreen({ slug }: { slug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlToken = searchParams.get("t")?.trim() ?? "";
  const { clearCart } = useCart();

  const [resolvedToken, setResolvedToken] = useState<string | null>(null);
  const [tokenChecked, setTokenChecked] = useState(false);
  const [forcedInvalid, setForcedInvalid] = useState(false);

  const [justPlacedBanner, setJustPlacedBanner] = useState<number | null>(null);
  const bannerCheckedRef = useRef(false);

  // Track status diffs between polls for gentle highlight rings.
  const prevOrderStatusesRef = useRef<Map<number, OrderStatus> | null>(null);
  const prevPaymentStatusRef = useRef<PaymentState | null>(null);
  const clearedCartOnCloseRef = useRef(false);

  const [changedOrderNos, setChangedOrderNos] = useState<Set<number>>(
    () => new Set()
  );
  const [stepperHighlighted, setStepperHighlighted] = useState(false);
  const [paymentHighlighted, setPaymentHighlighted] = useState(false);

  const [billOpen, setBillOpen] = useState(false);
  const [lastPaidBill, setLastPaidBill] = useState<BillData | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (urlToken) {
        saveStoredToken(slug, urlToken);
        setResolvedToken(urlToken);
        setTokenChecked(true);
        return;
      }

      const stored = getStoredToken(slug);
      if (stored) {
        setResolvedToken(stored);
        setTokenChecked(true);
        router.replace(customerStatusHref(slug, stored), { scroll: false });
        return;
      }

      setResolvedToken(null);
      setTokenChecked(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [slug, urlToken, router]);

  const { state, isReconnecting, hadSessionOnce, refetchNow, retry } =
    useSession(slug, forcedInvalid ? null : resolvedToken);

  const activeData = state.status === "ready" ? state.data : null;
  const activeSession = activeData?.session ?? null;

  // Consume one-time "just placed" flag once session data arrives.
  useEffect(() => {
    if (!activeSession || bannerCheckedRef.current) return;
    bannerCheckedRef.current = true;
    if (consumeJustPlacedOrder(slug)) {
      const latestOrder = activeSession.orders[activeSession.orders.length - 1];
      if (latestOrder) {
        const orderNo = latestOrder.order_no;
        const timer = window.setTimeout(() => {
          setJustPlacedBanner(orderNo);
        }, 0);
        return () => window.clearTimeout(timer);
      }
    }
  }, [activeSession, slug]);

  // Clear local cart when a table session transitions from open to closed.
  useEffect(() => {
    if (
      state.status === "ready" &&
      hadSessionOnce &&
      !state.data.session &&
      !clearedCartOnCloseRef.current
    ) {
      clearedCartOnCloseRef.current = true;
      clearCart();
    }
  }, [state, hadSessionOnce, clearCart]);

  // Detect order status / payment status changes between polls for gentle highlight.
  useEffect(() => {
    if (!activeSession) return;

    const nextMap = new Map<number, OrderStatus>();
    for (const order of activeSession.orders) {
      nextMap.set(order.order_no, order.status);
    }

    const prevMap = prevOrderStatusesRef.current;
    const prevPay = prevPaymentStatusRef.current;

    prevOrderStatusesRef.current = nextMap;
    prevPaymentStatusRef.current = activeSession.payment_status;

    if (!prevMap || !prevPay) return;

    const changed = new Set<number>();
    for (const [orderNo, status] of nextMap.entries()) {
      const oldStatus = prevMap.get(orderNo);
      if (oldStatus !== undefined && oldStatus !== status) {
        changed.add(orderNo);
      }
    }
    const payChanged = prevPay !== activeSession.payment_status;

    if (changed.size === 0 && !payChanged) return;

    const startTimer = window.setTimeout(() => {
      if (changed.size > 0) {
        setChangedOrderNos(changed);
        setStepperHighlighted(true);
      }
      if (payChanged) {
        setPaymentHighlighted(true);
      }
    }, 0);

    const clearTimer = window.setTimeout(() => {
      setChangedOrderNos(new Set());
      setStepperHighlighted(false);
      setPaymentHighlighted(false);
    }, 2200);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(clearTimer);
    };
  }, [activeSession]);

  const activeBillData = useMemo<BillData | null>(() => {
    if (!activeData || !activeSession) return null;
    const counted = activeSession.orders.filter(
      (o) => o.status !== "cancelled" && o.status !== "pending_approval"
    );
    const subtotalPaise = counted.reduce((sum, o) => sum + o.subtotal_paise, 0);
    const servicePaise = counted.reduce((sum, o) => sum + o.service_paise, 0);
    const taxPaise = counted.reduce((sum, o) => sum + o.tax_paise, 0);

    return {
      label: activeSession.bill.label,
      status: "open",
      opened_at: activeSession.bill.opened_at,
      closed_at: null,
      table_label: activeData.table.label,
      restaurant: activeSession.bill.restaurant,
      lines: mergeBillLines(activeSession.orders),
      totals: {
        subtotal_paise: subtotalPaise,
        service_paise: servicePaise,
        tax_paise: taxPaise,
        bill_paise: activeSession.bill_paise,
        paid_paise: activeSession.paid_paise,
        cash_paise: activeSession.bill.cash_paise,
        upi_paise: activeSession.bill.upi_paise,
        balance_paise: activeSession.balance_paise,
        payment_status:
          activeSession.bill_paise === 0
            ? "no_charge"
            : activeSession.payment_status,
      },
    };
  }, [activeData, activeSession]);

  // Preserve the latest paid bill snapshot in memory so the closed thank-you screen
  // still offers Download bill (without the "Provisional bill" line). Clear it if
  // the open session is no longer paid (e.g. a new item was added).
  useEffect(() => {
    if (!activeBillData) return;
    const nextValue =
      activeBillData.totals.payment_status === "paid" ? activeBillData : null;
    const timer = window.setTimeout(() => {
      setLastPaidBill(nextValue);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeBillData]);

  const latestNonCancelledOrderNo = useMemo(() => {
    if (!activeSession) return null;
    const nonCancelled = activeSession.orders.filter(
      (o) => o.status !== "cancelled"
    );
    return (
      nonCancelled[nonCancelled.length - 1]?.order_no ??
      activeSession.orders[activeSession.orders.length - 1]?.order_no ??
      null
    );
  }, [activeSession]);

  if (!tokenChecked) {
    return <StatusSkeleton />;
  }

  if (!resolvedToken) {
    return <MissingTokenState />;
  }

  if (forcedInvalid || state.status === "invalid_table") {
    return <InvalidTableState />;
  }

  if (state.status === "idle" || state.status === "loading") {
    return <StatusSkeleton />;
  }

  if (state.status === "error") {
    return <MenuErrorState message={state.message} onRetry={retry} />;
  }

  const { data } = state;
  const menuHref = customerMenuHref(slug, resolvedToken);

  if (!data.session) {
    if (hadSessionOnce) {
      const closedBill: BillData | null = lastPaidBill
        ? {
            ...lastPaidBill,
            status: "closed",
          }
        : null;

      return (
        <>
          <ClosedScreen
            restaurantName={data.restaurant.name}
            menuHref={menuHref}
            onDownloadBill={closedBill ? () => setBillOpen(true) : undefined}
          />
          <BillDialog
            open={billOpen && closedBill !== null}
            bill={closedBill}
            onClose={() => setBillOpen(false)}
          />
        </>
      );
    }
    return (
      <EmptyScreen
        restaurantName={data.restaurant.name}
        tableLabel={data.table.label}
        menuHref={menuHref}
      />
    );
  }

  const headerTitle =
    latestNonCancelledOrderNo !== null
      ? `Order #${latestNonCancelledOrderNo}`
      : "Your Order";

  const canAddMore = data.settings.accept_orders;

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col bg-surface pb-[calc(108px+env(safe-area-inset-bottom))]">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-outline-subtle bg-surface/95 px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))] backdrop-blur">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href={menuHref}
            aria-label="Back to menu"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-card text-on-surface shadow-sm transition-colors hover:bg-surface-container"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate font-headline text-headline-md text-on-surface">
              {headerTitle}
            </h1>
            <div className="flex items-center gap-2">
              <span className="truncate text-body-md text-on-surface-variant">
                {data.restaurant.name}
              </span>
              {isReconnecting ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning-container px-2 py-0.5 text-[11px] font-semibold text-on-warning-container">
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  Reconnecting…
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-container px-3 py-1.5 text-label-md font-semibold text-on-primary-container">
          <UtensilsCrossed className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{data.table.label}</span>
        </span>
      </header>

      <main className="flex flex-1 flex-col gap-4 px-4 pt-4">
        {/* One-time dismissible confirmation banner */}
        {justPlacedBanner !== null ? (
          <section
            role="status"
            className="flex items-center justify-between gap-3 rounded-lg bg-success-container p-3 text-on-success-container"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success text-on-error shadow-sm">
                <Check className="h-5 w-5 stroke-[3]" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <h2 className="font-headline text-title-md text-on-success-container">
                  Order #{justPlacedBanner} placed!
                </h2>
                <p className="text-body-md text-on-success-container">
                  Sent to the kitchen for {data.table.label}.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setJustPlacedBanner(null)}
              aria-label="Dismiss"
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-success-container transition-colors hover:bg-success/15"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </section>
        ) : null}

        <ProgressStepper
          orders={data.session.orders}
          highlighted={stepperHighlighted}
        />

        <BillCard
          session={data.session}
          paymentHighlighted={paymentHighlighted}
          onDownloadBill={
            data.session.payment_status === "paid" && activeBillData
              ? () => setBillOpen(true)
              : undefined
          }
        />

        <PaymentSection
          slug={slug}
          token={resolvedToken}
          restaurantName={data.restaurant.name}
          settings={data.settings}
          session={data.session}
          upi={data.upi}
          onClaimSuccess={refetchNow}
          onInvalidTable={() => setForcedInvalid(true)}
        />

        <OrderList
          orders={data.session.orders}
          changedOrderNos={changedOrderNos}
        />

        <footer className="pb-2 pt-2 text-center">
          <Link
            href="/privacy"
            className="text-xs text-on-surface-variant underline-offset-2 hover:text-on-surface hover:underline"
          >
            Privacy
          </Link>
        </footer>
      </main>

      {/* Sticky Bottom Thumb-Zone Action */}
      <div className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t border-outline-subtle bg-surface/95 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        {canAddMore ? (
          <Link
            href={menuHref}
            className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 active:scale-[0.99]"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>Add more items</span>
          </Link>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              disabled
              className="inline-flex min-h-[52px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-md bg-surface-container px-6 text-label-lg font-semibold text-on-surface-variant"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>Add more items</span>
            </button>
            <span className="text-xs text-on-surface-variant">
              Ordering is paused right now.
            </span>
          </div>
        )}
      </div>

      <BillDialog
        open={billOpen && activeBillData !== null}
        bill={activeBillData}
        onClose={() => setBillOpen(false)}
      />
    </div>
  );
}
