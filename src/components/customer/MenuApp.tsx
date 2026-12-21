"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  clearStoredToken,
  getStoredToken,
  saveStoredToken,
} from "@/lib/customer/token";
import { customerMenuHref } from "@/lib/customer/links";
import { computeCartTotals } from "@/lib/customer/cart";
import { useMenu } from "@/lib/customer/useMenu";
import { useCart } from "@/components/customer/CartProvider";
import { Header } from "@/components/customer/Header";
import { SearchBar } from "@/components/customer/SearchBar";
import { CategoryChips } from "@/components/customer/CategoryChips";
import { MenuSection } from "@/components/customer/MenuSection";
import { ItemSheet } from "@/components/customer/ItemSheet";
import { CartBar } from "@/components/customer/CartBar";
import { CartSheet } from "@/components/customer/CartSheet";
import {
  ActiveOrderBanner,
  CartReconcileNotice,
  OrderingPausedBanner,
} from "@/components/customer/Banners";
import {
  InvalidTableState,
  MenuEmptyState,
  MenuErrorState,
  MenuSkeleton,
  MissingTokenState,
  NoSearchResultsState,
} from "@/components/customer/StateScreens";
import type { PublicMenuItem, PublicMenuResponse } from "@/types/public";

export function MenuApp({ slug }: { slug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlToken = searchParams.get("t")?.trim() ?? "";

  const [resolvedToken, setResolvedToken] = useState<string | null>(null);
  const [tokenChecked, setTokenChecked] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [detailItem, setDetailItem] = useState<PublicMenuItem | null>(null);
  const [cartSheetOpen, setCartSheetOpen] = useState(false);
  const [showReconcileNotice, setShowReconcileNotice] = useState(false);

  const sectionRefs = useRef<Map<string, HTMLElement>>(new Map());
  const suppressObserverRef = useRef(false);

  const cart = useCart();

  // Resolve QR token from URL (?t=) or localStorage fallback; preserve ?t= in URL.
  useEffect(() => {
    let nextToken: string | null = null;
    if (urlToken) {
      saveStoredToken(slug, urlToken);
      nextToken = urlToken;
    } else {
      const stored = getStoredToken(slug);
      if (stored) {
        nextToken = stored;
        router.replace(customerMenuHref(slug, stored), { scroll: false });
      }
    }

    const timer = window.setTimeout(() => {
      setResolvedToken(nextToken);
      setTokenChecked(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug, urlToken, router]);

  const handleMenuSuccess = useCallback(
    (data: PublicMenuResponse) => {
      const removed = cart.reconcileWithItems(data.items);
      if (removed > 0) {
        setShowReconcileNotice(true);
      }
    },
    [cart]
  );

  const handleInvalidTable = useCallback(() => {
    clearStoredToken(slug);
  }, [slug]);

  const { state, retry } = useMenu(slug, resolvedToken, {
    onSuccess: handleMenuSuccess,
    onInvalidTable: handleInvalidTable,
  });

  // Also reconcile once cart finishes hydrating if menu arrived first.
  useEffect(() => {
    if (!cart.hydrated || state.status !== "ready") return;
    const removed = cart.reconcileWithItems(state.data.items);
    if (removed > 0) {
      const timer = window.setTimeout(() => {
        setShowReconcileNotice(true);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [cart.hydrated, state, cart]);

  const menuData = state.status === "ready" ? state.data : null;

  const groupedSections = useMemo(() => {
    if (!menuData) return [];
    const q = searchQuery.trim().toLowerCase();

    return menuData.categories
      .map((category) => {
        const items = menuData.items.filter((item) => {
          if (item.category_id !== category.id) return false;
          if (!q) return true;
          const desc = (item.description ?? "").toLowerCase();
          return item.name.toLowerCase().includes(q) || desc.includes(q);
        });
        return { category, items };
      })
      .filter((section) => section.items.length > 0);
  }, [menuData, searchQuery]);

  // Track visible category section via IntersectionObserver (scroll-spy).
  useEffect(() => {
    if (groupedSections.length === 0 || searchQuery.trim().length > 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (suppressObserverRef.current) return;
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const id = visible[0].target.getAttribute("data-category-id");
          if (id) setActiveCategoryId(id);
        }
      },
      {
        rootMargin: "-200px 0px -55% 0px",
        threshold: 0.01,
      }
    );

    for (const section of groupedSections) {
      const el = sectionRefs.current.get(section.category.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [groupedSections, searchQuery]);

  const { totalQty, subtotalPaise } = useMemo(() => {
    if (!menuData) return { totalQty: 0, subtotalPaise: 0 };
    return computeCartTotals(cart.lines, menuData.items);
  }, [cart.lines, menuData]);

  // Automatically close CartSheet if last line is removed.
  const isCartSheetVisible = cartSheetOpen && totalQty > 0;

  function handleSelectCategory(categoryId: string) {
    setActiveCategoryId(categoryId);
    suppressObserverRef.current = true;

    if (categoryId === "all") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const el = sectionRefs.current.get(categoryId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    window.setTimeout(() => {
      suppressObserverRef.current = false;
    }, 600);
  }

  if (!tokenChecked) {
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

  const { restaurant, table, settings, categories, items, session } = state.data;
  const orderingPaused = !settings.accept_orders;
  const hasAnyItems = items.length > 0;

  const detailLine = detailItem ? cart.getLine(detailItem.id) : undefined;

  return (
    <div className="customer-app mx-auto flex min-h-[100dvh] max-w-[480px] flex-col bg-surface pb-[calc(112px+env(safe-area-inset-bottom))]">
      {/* Sticky Top Header + Search + Category Chips */}
      <header className="sticky top-0 z-20 flex flex-col gap-3 border-b border-outline-subtle bg-surface/95 px-4 pb-2.5 pt-[calc(12px+env(safe-area-inset-top))] backdrop-blur-sm">
        <Header restaurant={restaurant} tableLabel={table.label} />

        {hasAnyItems ? (
          <>
            <SearchBar value={searchQuery} onChange={setSearchQuery} />
            <CategoryChips
              categories={categories}
              activeCategoryId={activeCategoryId}
              onSelect={handleSelectCategory}
            />
          </>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col gap-5 px-4 pt-4">
        {orderingPaused ? <OrderingPausedBanner /> : null}

        {session ? (
          <ActiveOrderBanner
            slug={slug}
            token={resolvedToken}
            billPaise={session.bill_paise}
          />
        ) : null}

        {showReconcileNotice ? (
          <CartReconcileNotice onDismiss={() => setShowReconcileNotice(false)} />
        ) : null}

        {!hasAnyItems ? (
          <MenuEmptyState />
        ) : groupedSections.length === 0 ? (
          <NoSearchResultsState onClear={() => setSearchQuery("")} />
        ) : (
          groupedSections.map(({ category, items: sectionItems }) => (
            <MenuSection
              key={category.id}
              category={category}
              items={sectionItems}
              orderingPaused={orderingPaused}
              getQuantity={(itemId) => cart.getLine(itemId)?.quantity ?? 0}
              onOpenDetail={(item) => setDetailItem(item)}
              onAddOne={(item) => cart.addOne(item.id)}
              onDecrementOne={(item) => cart.decrementOne(item.id)}
              sectionRef={(el) => {
                if (el) sectionRefs.current.set(category.id, el);
                else sectionRefs.current.delete(category.id);
              }}
            />
          ))
        )}
      </main>

      {/* Sticky Bottom Cart Bar (hidden when empty or paused) */}
      {!orderingPaused && totalQty > 0 ? (
        <CartBar
          totalQty={totalQty}
          subtotalPaise={subtotalPaise}
          onOpen={() => setCartSheetOpen(true)}
        />
      ) : null}

      {/* Item Detail Bottom Sheet */}
      <ItemSheet
        item={detailItem}
        existingQuantity={detailLine?.quantity ?? 0}
        existingNote={detailLine?.note ?? ""}
        orderingPaused={orderingPaused}
        onClose={() => setDetailItem(null)}
        onSubmit={(item, quantity, note) =>
          cart.upsertLine(item.id, quantity, note)
        }
      />

      {/* Cart Bottom Sheet */}
      <CartSheet
        open={isCartSheetVisible}
        slug={slug}
        token={resolvedToken}
        tableLabel={table.label}
        lines={cart.lines}
        items={items}
        settings={settings}
        subtotalPaise={subtotalPaise}
        onClose={() => setCartSheetOpen(false)}
        onIncrement={(id) => cart.addOne(id)}
        onDecrement={(id) => cart.decrementOne(id)}
        onRemove={(id) => cart.removeLine(id)}
        onUpdateNote={(id, note) => cart.setLineNote(id, note)}
      />
    </div>
  );
}
