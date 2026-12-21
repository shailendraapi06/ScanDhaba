"use client";

import { useMemo, useState } from "react";
import { FolderPlus, Layers, Plus, Search, UtensilsCrossed } from "lucide-react";
import {
  updateItemPriceAction,
  updateItemStockAction,
} from "@/app/admin/(panel)/menu/actions";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { CategoryChips } from "@/components/admin/menu/CategoryChips";
import { ItemCard } from "@/components/admin/menu/ItemCard";
import { ItemSheet } from "@/components/admin/menu/ItemSheet";
import { CategoryManager } from "@/components/admin/menu/CategoryManager";
import type { MenuCategoryRow, MenuItemRow } from "@/types/database";

interface MenuListProps {
  restaurantId: string;
  initialCategories: MenuCategoryRow[];
  initialItems: MenuItemRow[];
}

function sortItemsByMenuOrder(
  items: MenuItemRow[],
  categories: MenuCategoryRow[]
): MenuItemRow[] {
  const catOrder = new Map<string, number>();
  categories.forEach((cat, idx) => {
    catOrder.set(cat.id, cat.sort_order ?? idx);
  });

  return [...items].sort((a, b) => {
    const orderA = catOrder.get(a.category_id) ?? Number.MAX_SAFE_INTEGER;
    const orderB = catOrder.get(b.category_id) ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
    return a.name.localeCompare(b.name);
  });
}

export function MenuList({
  restaurantId,
  initialCategories,
  initialItems,
}: MenuListProps) {
  const { showToast } = useToast();

  const [categories, setCategories] =
    useState<MenuCategoryRow[]>(initialCategories);
  const [items, setItems] = useState<MenuItemRow[]>(() =>
    sortItemsByMenuOrder(initialItems, initialCategories)
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | "all">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [stockPendingIds, setStockPendingIds] = useState<Set<string>>(
    () => new Set()
  );

  const [itemSheetOpen, setItemSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemRow | null>(null);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);

  const hasCategories = categories.length > 0;

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      map.set(cat.id, cat.name);
    }
    return map;
  }, [categories]);

  const itemCountsByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      counts[item.category_id] = (counts[item.category_id] ?? 0) + 1;
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchCategory =
        selectedCategoryId === "all" ||
        item.category_id === selectedCategoryId;
      const matchSearch = q === "" || item.name.toLowerCase().includes(q);
      return matchCategory && matchSearch;
    });
  }, [items, selectedCategoryId, searchQuery]);

  function openAddItem() {
    if (!hasCategories) return;
    setEditingItem(null);
    setItemSheetOpen(true);
  }

  function openEditItem(item: MenuItemRow) {
    setEditingItem(item);
    setItemSheetOpen(true);
  }

  function handleItemSaved(savedItem: MenuItemRow, mode: "created" | "updated") {
    setItems((prev) => {
      const next =
        mode === "created"
          ? [...prev, savedItem]
          : prev.map((it) => (it.id === savedItem.id ? savedItem : it));
      return sortItemsByMenuOrder(next, categories);
    });
  }

  function handleItemDeleted(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  function handleCategoriesChange(nextCategories: MenuCategoryRow[]) {
    setCategories(nextCategories);
    setItems((prev) => sortItemsByMenuOrder(prev, nextCategories));
    if (
      selectedCategoryId !== "all" &&
      !nextCategories.some((cat) => cat.id === selectedCategoryId)
    ) {
      setSelectedCategoryId("all");
    }
  }

  async function handleToggleStock(item: MenuItemRow, nextAvailable: boolean) {
    const previousAvailable = item.is_available;

    // Optimistic update
    setItems((prev) =>
      prev.map((it) =>
        it.id === item.id ? { ...it, is_available: nextAvailable } : it
      )
    );
    setStockPendingIds((prev) => new Set(prev).add(item.id));

    try {
      const result = await updateItemStockAction({
        id: item.id,
        is_available: nextAvailable,
      });

      if (!result.ok) {
        // Rollback on failure
        setItems((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, is_available: previousAvailable } : it
          )
        );
        showToast(result.error, "error");
        return;
      }

      showToast(
        nextAvailable ? `${item.name} is back in stock` : `${item.name} marked out of stock`,
        "success"
      );
    } catch {
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...it, is_available: previousAvailable } : it
        )
      );
      showToast(
        "Cannot connect right now. Stock status was not saved.",
        "error"
      );
    } finally {
      setStockPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  }

  async function handleSavePrice(
    item: MenuItemRow,
    newPricePaise: number,
    rawRupees: string
  ): Promise<boolean> {
    const previousPaise = item.price_paise;

    // Optimistic update
    setItems((prev) =>
      prev.map((it) =>
        it.id === item.id ? { ...it, price_paise: newPricePaise } : it
      )
    );

    try {
      const result = await updateItemPriceAction({
        id: item.id,
        price: rawRupees,
      });

      if (!result.ok) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, price_paise: previousPaise } : it
          )
        );
        showToast(result.error, "error");
        return false;
      }

      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...it, price_paise: result.price_paise } : it
        )
      );
      showToast("Price updated", "success");
      return true;
    } catch {
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id ? { ...it, price_paise: previousPaise } : it
        )
      );
      showToast("Cannot connect right now. Price was not saved.", "error");
      return false;
    }
  }

  const defaultCategoryForAdd =
    selectedCategoryId !== "all" ? selectedCategoryId : categories[0]?.id;

  return (
    <div className="flex flex-col gap-4 pb-16 lg:gap-6 lg:pb-0">
      {/* Header */}
      <header className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        <div className="min-w-0">
          <h1 className="text-headline-lg font-bold text-on-surface">Menu</h1>
          <p className="text-body-sm text-on-surface-variant lg:text-body-md">
            Tap any price to edit it quickly, or toggle stock right on the card.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:gap-3">
          <button
            type="button"
            onClick={() => setCategoryManagerOpen(true)}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 text-label-md font-semibold text-on-primary-container-admin transition-colors hover:bg-primary-container lg:px-4 lg:text-label-lg"
          >
            <Layers className="h-5 w-5" aria-hidden="true" />
            <span>Manage categories</span>
          </button>

          <button
            type="button"
            onClick={openAddItem}
            disabled={!hasCategories}
            title={!hasCategories ? "Add a category first" : undefined}
            className="hidden min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 lg:inline-flex"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>Add Item</span>
          </button>
        </div>
      </header>

      {/* Hint when Add Item is disabled due to missing categories */}
      {!hasCategories ? (
        <p className="text-body-sm font-medium text-on-warning-container rounded-md bg-warning-container px-3.5 py-2.5">
          Add at least one category before adding menu items.
        </p>
      ) : null}

      {/* Search + Category Chips */}
      {hasCategories ? (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <div className="relative w-full lg:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-on-surface-variant"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes…"
              aria-label="Search dishes"
              className="pl-11"
            />
          </div>

          <CategoryChips
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            onSelect={setSelectedCategoryId}
          />
        </div>
      ) : null}

      {/* Empty states / Menu Grid */}
      {!hasCategories ? (
        <section className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-outline-admin bg-surface-card p-8 text-center lg:p-12">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-container text-on-primary-container-admin">
            <FolderPlus className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="max-w-sm">
            <h2 className="text-headline-md font-bold text-on-surface">
              Start by adding a category
            </h2>
            <p className="mt-1 text-body-md text-on-surface-variant">
              Group your dishes into sections like Starters, Main Course,
              Breads, or Drinks so customers can browse easily.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCategoryManagerOpen(true)}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>Add your first category</span>
          </button>
        </section>
      ) : items.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-outline-admin bg-surface-card p-8 text-center lg:p-12">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-container text-on-surface-variant">
            <UtensilsCrossed className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="max-w-sm">
            <h2 className="text-headline-md font-bold text-on-surface">
              No dishes yet
            </h2>
            <p className="mt-1 text-body-md text-on-surface-variant">
              Add your first dish so it shows up on your QR menu.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddItem}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-6 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-95"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>Add Item</span>
          </button>
        </section>
      ) : filteredItems.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-3 rounded-lg border border-outline-variant bg-surface-card p-8 text-center">
          <h2 className="text-title-lg font-semibold text-on-surface">
            No matching dishes
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            Try a different search word or switch the category filter to All.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSelectedCategoryId("all");
            }}
            className="mt-1 inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md border border-outline-admin bg-surface-card px-5 text-label-md font-semibold text-on-surface hover:bg-surface-container"
          >
            Clear filters
          </button>
        </section>
      ) : (
        <section
          aria-label="Menu items"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
        >
          {filteredItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              categoryName={categoryMap.get(item.category_id) ?? "Menu"}
              onEdit={openEditItem}
              onToggleStock={(it, next) => void handleToggleStock(it, next)}
              onSavePrice={handleSavePrice}
              stockPending={stockPendingIds.has(item.id)}
            />
          ))}
        </section>
      )}

      {/* Phone Floating "+ Add Item" Button */}
      <button
        type="button"
        onClick={openAddItem}
        disabled={!hasCategories}
        aria-label={
          hasCategories ? "Add item" : "Add a category first to add items"
        }
        className="fixed bottom-[calc(80px+env(safe-area-inset-bottom))] right-4 z-30 inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-5 text-label-lg font-semibold text-on-primary shadow-lg transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 lg:hidden"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        <span>Add Item</span>
      </button>

      {/* Add / Edit Item Sheet (bottom sheet on phone, side drawer on desktop) */}
      <ItemSheet
        open={itemSheetOpen}
        restaurantId={restaurantId}
        categories={categories}
        item={editingItem}
        defaultCategoryId={defaultCategoryForAdd}
        onClose={() => {
          setItemSheetOpen(false);
          setEditingItem(null);
        }}
        onSaved={handleItemSaved}
        onDeleted={handleItemDeleted}
      />

      {/* Category Management Sheet */}
      <CategoryManager
        open={categoryManagerOpen}
        categories={categories}
        itemCountsByCategory={itemCountsByCategory}
        onClose={() => setCategoryManagerOpen(false)}
        onCategoriesChange={handleCategoriesChange}
      />
    </div>
  );
}
