"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { getStoredToken, saveStoredToken, clearStoredToken } from "@/lib/customer/token";
import {
  customerMenuHref,
  customerReviewHref,
  customerStatusHref,
} from "@/lib/customer/links";
import {
  computeCartTotals,
  reconcileCartWithMenu,
  type CartLine,
} from "@/lib/customer/cart";
import { computePricing } from "@/lib/pricing";
import { useMenu } from "@/lib/customer/useMenu";
import { useCart } from "@/components/customer/CartProvider";
import { submitPublicOrder } from "@/lib/customer/placeOrder";
import {
  loadSavedContact,
  markJustPlacedOrder,
  saveCustomerContact,
} from "@/lib/customer/orderResult";
import { customerPhoneSchema } from "@/lib/validation/public";
import { OrderingPausedBanner } from "@/components/customer/Banners";
import {
  InvalidTableState,
  MenuErrorState,
  MenuSkeleton,
  MissingTokenState,
} from "@/components/customer/StateScreens";
import { ReviewLine } from "@/components/customer/review/ReviewLine";
import { NotesField } from "@/components/customer/review/NotesField";
import { OptionalContact } from "@/components/customer/review/OptionalContact";
import { BillSummary } from "@/components/customer/review/BillSummary";
import { PlaceOrderBar } from "@/components/customer/review/PlaceOrderBar";
import {
  ChangedItemsBanner,
  EmptyCartReviewState,
  GenericErrorBanner,
  NetworkUnknownOutcomePanel,
  UnavailableItemsPanel,
} from "@/components/customer/review/ErrorPanels";
import type { PublicMenuItem } from "@/types/public";

type ReviewErrorState =
  | null
  | {
      kind: "changed";
      message: string;
      removedNames: string[];
    }
  | {
      kind: "unavailable";
      itemIds: string[];
      names: string[];
    }
  | { kind: "network_unknown" }
  | { kind: "generic"; message: string };

export function ReviewScreen({ slug }: { slug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlToken = searchParams.get("t")?.trim() ?? "";

  const [resolvedToken, setResolvedToken] = useState<string | null>(null);
  const [tokenChecked, setTokenChecked] = useState(false);

  const [orderNote, setOrderNote] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [reviewError, setReviewError] = useState<ReviewErrorState>(null);

  const cart = useCart();
  const { state, retry, setToken, refetchMenu } = useMenu();

  // Resolve QR token from URL (?t=) or localStorage fallback; preserve ?t=.
  useEffect(() => {
    let nextToken: string | null = null;
    if (urlToken) {
      saveStoredToken(slug, urlToken);
      nextToken = urlToken;
    } else {
      const stored = getStoredToken(slug);
      if (stored) {
        nextToken = stored;
        router.replace(customerReviewHref(slug, stored), { scroll: false });
      }
    }

    setToken(nextToken);
    const saved = loadSavedContact(slug);
    const timer = window.setTimeout(() => {
      setCustomerName(saved.name);
      setCustomerPhone(saved.phone);
      setResolvedToken(nextToken);
      setTokenChecked(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug, urlToken, router, setToken]);

  const menuData = state.status === "ready" ? state.data : null;

  const itemMap = useMemo(() => {
    const map = new Map<string, PublicMenuItem>();
    if (menuData) {
      for (const item of menuData.items) {
        map.set(item.id, item);
      }
    }
    return map;
  }, [menuData]);

  // Keep only lines that exist in the loaded menu.
  const activeLines = useMemo(() => {
    if (!menuData) return [];
    return cart.lines
      .map((line) => {
        const item = itemMap.get(line.menu_item_id);
        return item ? { line, item } : null;
      })
      .filter(
        (entry): entry is { line: CartLine; item: PublicMenuItem } =>
          entry !== null
      );
  }, [cart.lines, itemMap, menuData]);

  const { subtotalPaise } = useMemo(() => {
    if (!menuData) return { totalQty: 0, subtotalPaise: 0 };
    return computeCartTotals(cart.lines, menuData.items);
  }, [cart.lines, menuData]);

  const pricing = useMemo(() => {
    if (!menuData) {
      return computePricing({
        subtotalPaise: 0,
        taxEnabled: false,
        taxPercent: 0,
        pricesIncludeTax: false,
        serviceChargePercent: 0,
      });
    }
    return computePricing({
      subtotalPaise,
      taxEnabled: menuData.settings.tax_enabled,
      taxPercent: menuData.settings.tax_percent,
      pricesIncludeTax: menuData.settings.prices_include_tax,
      serviceChargePercent: menuData.settings.service_charge_percent,
    });
  }, [menuData, subtotalPaise]);

  async function handlePlaceOrder() {
    if (submitLockRef.current || !resolvedToken || !menuData) return;
    if (activeLines.length === 0 || !menuData.settings.accept_orders) return;

    // Validate optional phone before locking/fetching.
    const phoneParsed = customerPhoneSchema.safeParse(customerPhone);
    if (!phoneParsed.success) {
      setPhoneError(
        phoneParsed.error.issues[0]?.message ??
          "Please enter a valid phone number."
      );
      return;
    }
    setPhoneError(null);
    setReviewError(null);

    // Double-tap lock (ref + state)
    submitLockRef.current = true;
    setSubmitting(true);

    try {
      // Snapshot what the customer saw right before the pre-check.
      const prevPriceMap = new Map<string, number>();
      const prevNameMap = new Map<string, string>();
      for (const item of menuData.items) {
        prevPriceMap.set(item.id, item.price_paise);
        prevNameMap.set(item.id, item.name);
      }
      const prevLines = [...cart.lines];

      // Step 2: Silent menu pre-check
      const fresh = await refetchMenu({ silent: true });
      if (!fresh.ok) {
        if (fresh.kind === "invalid_table") {
          return;
        }
        setReviewError({ kind: "network_unknown" });
        return;
      }

      if (!fresh.data.settings.accept_orders) {
        setReviewError({
          kind: "generic",
          message:
            "Ordering is paused right now. Please try again shortly or ask the staff.",
        });
        return;
      }

      // Check removed / unavailable items and price changes.
      const freshMap = new Map<string, PublicMenuItem>();
      for (const item of fresh.data.items) {
        freshMap.set(item.id, item);
      }

      const removedNames: string[] = [];
      let priceChanged = false;
      let qtyClamped = false;

      for (const line of prevLines) {
        const freshItem = freshMap.get(line.menu_item_id);
        if (!freshItem || !freshItem.is_available) {
          removedNames.push(prevNameMap.get(line.menu_item_id) ?? "Item");
          continue;
        }
        const prevPrice = prevPriceMap.get(line.menu_item_id);
        if (prevPrice !== undefined && freshItem.price_paise !== prevPrice) {
          priceChanged = true;
        }
        if (line.quantity < 1 || line.quantity > 20) {
          qtyClamped = true;
        }
      }

      const reconciled = reconcileCartWithMenu(prevLines, fresh.data.items);
      if (removedNames.length > 0 || priceChanged || qtyClamped || reconciled.removedCount > 0) {
        cart.reconcileWithItems(fresh.data.items);
        setReviewError({
          kind: "changed",
          message:
            "A few things changed. Please check your order and place it again.",
          removedNames,
        });
        return;
      }

      // Remember optional name/phone for next visit.
      saveCustomerContact(slug, {
        name: customerName,
        phone: customerPhone,
      });

      // Step 3: POST /api/public/orders
      const outcome = await submitPublicOrder({
        slug,
        t: resolvedToken,
        items: reconciled.lines.map((line) => ({
          menu_item_id: line.menu_item_id,
          quantity: line.quantity,
          note: line.note.trim() || null,
        })),
        note: orderNote.trim() || null,
        customer_name: customerName.trim() || null,
        customer_phone: customerPhone.trim() || null,
      });

      if (outcome.ok) {
        cart.clearCart();
        markJustPlacedOrder(slug);
        router.replace(customerStatusHref(slug, resolvedToken));
        return;
      }

      if (outcome.kind === "network_error") {
        setReviewError({ kind: "network_unknown" });
        return;
      }

      switch (outcome.code) {
        case "INVALID_TABLE": {
          clearStoredToken(slug);
          void refetchMenu({ silent: false });
          return;
        }
        case "ORDERING_PAUSED": {
          setReviewError({
            kind: "generic",
            message:
              "Ordering is paused right now. Please try again shortly or ask the staff.",
          });
          void refetchMenu({ silent: true });
          return;
        }
        case "ITEM_UNAVAILABLE": {
          const names = outcome.itemIds.map(
            (id) => itemMap.get(id)?.name ?? "Unavailable dish"
          );
          setReviewError({
            kind: "unavailable",
            itemIds: outcome.itemIds,
            names,
          });
          return;
        }
        case "RATE_LIMITED": {
          setReviewError({
            kind: "generic",
            message:
              "You are placing orders too quickly. Please wait a minute and try again.",
          });
          return;
        }
        case "EMPTY_ORDER":
        case "TOO_MANY_LINES":
        case "INVALID_QUANTITY":
        case "INVALID_REQUEST":
        case "PAYLOAD_TOO_LARGE": {
          setReviewError({
            kind: "generic",
            message:
              "Something is not right with this order. Please check the items and try again.",
          });
          return;
        }
        default: {
          setReviewError({
            kind: "generic",
            message: "Something went wrong. Please try again in a moment.",
          });
        }
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }

  function handleRemoveUnavailable() {
    if (!reviewError || reviewError.kind !== "unavailable") return;
    for (const id of reviewError.itemIds) {
      cart.removeLine(id);
    }
    setReviewError(null);
    void refetchMenu({ silent: true });
  }

  if (!tokenChecked || !cart.hydrated) {
    return <MenuSkeleton />;
  }

  if (!resolvedToken) {
    return <MissingTokenState />;
  }

  if (state.status === "idle" || state.status === "loading") {
    return <MenuSkeleton />;
  }

  if (state.status === "invalid_table") {
    return <InvalidTableState />;
  }

  if (state.status === "error") {
    return <MenuErrorState message={state.message} onRetry={retry} />;
  }

  const { table, settings, session } = state.data;
  const orderingPaused = !settings.accept_orders;
  const isEmpty = activeLines.length === 0;

  return (
    <div className="customer-app mx-auto flex min-h-[100dvh] max-w-[480px] flex-col bg-surface pb-[calc(108px+env(safe-area-inset-bottom))]">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-outline-subtle bg-surface/95 px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))] backdrop-blur-sm">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href={customerMenuHref(slug, resolvedToken)}
            aria-label="Back to menu"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-outline bg-surface-card text-on-surface hover:bg-surface-container"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <h1 className="truncate font-headline text-headline-md text-on-surface">
            Your order
          </h1>
        </div>

        <span className="inline-flex shrink-0 items-center rounded-full bg-primary-container px-3 py-1.5 text-label-md font-semibold text-on-primary-container">
          {table.label}
        </span>
      </header>

      <main className="flex flex-1 flex-col gap-4 px-4 pt-4">
        {orderingPaused ? <OrderingPausedBanner /> : null}

        {reviewError?.kind === "changed" ? (
          <ChangedItemsBanner
            message={reviewError.message}
            removedNames={reviewError.removedNames}
            onDismiss={() => setReviewError(null)}
          />
        ) : reviewError?.kind === "unavailable" ? (
          <UnavailableItemsPanel
            names={reviewError.names}
            onRemoveAndContinue={handleRemoveUnavailable}
          />
        ) : reviewError?.kind === "network_unknown" ? (
          <NetworkUnknownOutcomePanel
            slug={slug}
            token={resolvedToken}
            onTryAgain={() => {
              setReviewError(null);
              void handlePlaceOrder();
            }}
          />
        ) : reviewError?.kind === "generic" ? (
          <GenericErrorBanner message={reviewError.message} />
        ) : null}

        {isEmpty ? (
          <EmptyCartReviewState
            slug={slug}
            token={resolvedToken}
            tableLabel={table.label}
          />
        ) : (
          <>
            {/* Dine-in table confirmation pill */}
            <div className="flex items-center gap-2 rounded-md bg-primary-container px-3 py-2.5 text-label-md font-semibold text-on-primary-container">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ordering for {table.label} • Dine-In</span>
            </div>

            {/* Editable order list */}
            <section
              aria-label="Selected items"
              className="flex flex-col divide-y divide-outline-subtle rounded-lg bg-surface-card p-4 shadow-[0_2px_10px_rgba(31,41,55,0.06)]"
            >
              {activeLines.map(({ line, item }) => (
                <ReviewLine
                  key={line.menu_item_id}
                  line={line}
                  item={item}
                  disabled={submitting}
                  onIncrement={() => cart.addOne(item.id)}
                  onDecrement={() => cart.decrementOne(item.id)}
                  onRemove={() => cart.removeLine(item.id)}
                  onUpdateNote={(note) => cart.setLineNote(item.id, note)}
                />
              ))}
            </section>

            {/* Whole-order cooking instructions */}
            <NotesField
              value={orderNote}
              onChange={setOrderNote}
              disabled={submitting}
            />

            {/* Optional contact details (collapsed by default) */}
            <OptionalContact
              name={customerName}
              phone={customerPhone}
              phoneError={phoneError}
              disabled={submitting}
              onNameChange={setCustomerName}
              onPhoneChange={(val) => {
                setCustomerPhone(val);
                if (phoneError) setPhoneError(null);
              }}
            />

            {/* Bill summary preview */}
            <BillSummary
              pricing={pricing}
              taxEnabled={settings.tax_enabled}
              taxPercent={settings.tax_percent}
              serviceChargePercent={settings.service_charge_percent}
              hasOpenSession={session !== null}
            />
          </>
        )}
      </main>

      {!isEmpty ? (
        <PlaceOrderBar
          totalPaise={pricing.totalPaise}
          submitting={submitting}
          disabled={orderingPaused}
          onPlaceOrder={() => void handlePlaceOrder()}
        />
      ) : null}
    </div>
  );
}
