"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  clampQuantity,
  loadStoredCart,
  reconcileCartWithMenu,
  sanitizeNote,
  saveStoredCart,
  type CartLine,
} from "@/lib/customer/cart";
import { CART_MAX_LINES } from "@/lib/validation/public";
import type { PublicMenuItem } from "@/types/public";

interface CartContextValue {
  slug: string;
  lines: CartLine[];
  hydrated: boolean;
  getLine: (menuItemId: string) => CartLine | undefined;
  addOne: (menuItemId: string) => void;
  decrementOne: (menuItemId: string) => void;
  upsertLine: (menuItemId: string, quantity: number, note?: string) => void;
  setLineNote: (menuItemId: string, note: string) => void;
  removeLine: (menuItemId: string) => void;
  clearCart: () => void;
  reconcileWithItems: (items: PublicMenuItem[]) => number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const linesRef = useRef<CartLine[]>([]);

  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  // Hydrate cart from localStorage after mount (SSR-safe).
  useEffect(() => {
    const stored = loadStoredCart(slug);
    linesRef.current = stored;
    const timer = window.setTimeout(() => {
      setLines(stored);
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug]);

  // Mirror cart changes back to localStorage once hydrated.
  useEffect(() => {
    if (!hydrated) return;
    saveStoredCart(slug, lines);
  }, [slug, lines, hydrated]);

  const getLine = useCallback(
    (menuItemId: string) =>
      lines.find((line) => line.menu_item_id === menuItemId),
    [lines]
  );

  const addOne = useCallback((menuItemId: string) => {
    setLines((prev) => {
      const existing = prev.find((line) => line.menu_item_id === menuItemId);
      if (existing) {
        return prev.map((line) =>
          line.menu_item_id === menuItemId
            ? { ...line, quantity: clampQuantity(line.quantity + 1) }
            : line
        );
      }
      if (prev.length >= CART_MAX_LINES) return prev;
      return [...prev, { menu_item_id: menuItemId, quantity: 1, note: "" }];
    });
  }, []);

  const decrementOne = useCallback((menuItemId: string) => {
    setLines((prev) => {
      const existing = prev.find((line) => line.menu_item_id === menuItemId);
      if (!existing) return prev;
      if (existing.quantity <= 1) {
        return prev.filter((line) => line.menu_item_id !== menuItemId);
      }
      return prev.map((line) =>
        line.menu_item_id === menuItemId
          ? { ...line, quantity: line.quantity - 1 }
          : line
      );
    });
  }, []);

  const upsertLine = useCallback(
    (menuItemId: string, quantity: number, note?: string) => {
      setLines((prev) => {
        if (quantity <= 0) {
          return prev.filter((line) => line.menu_item_id !== menuItemId);
        }
        const safeQty = clampQuantity(quantity);
        const existing = prev.find((line) => line.menu_item_id === menuItemId);
        if (existing) {
          return prev.map((line) =>
            line.menu_item_id === menuItemId
              ? {
                  ...line,
                  quantity: safeQty,
                  note: note !== undefined ? sanitizeNote(note) : line.note,
                }
              : line
          );
        }
        if (prev.length >= CART_MAX_LINES) return prev;
        return [
          ...prev,
          {
            menu_item_id: menuItemId,
            quantity: safeQty,
            note: note !== undefined ? sanitizeNote(note) : "",
          },
        ];
      });
    },
    []
  );

  const setLineNote = useCallback((menuItemId: string, note: string) => {
    const cleanNote = sanitizeNote(note);
    setLines((prev) =>
      prev.map((line) =>
        line.menu_item_id === menuItemId ? { ...line, note: cleanNote } : line
      )
    );
  }, []);

  const removeLine = useCallback((menuItemId: string) => {
    setLines((prev) => prev.filter((line) => line.menu_item_id !== menuItemId));
  }, []);

  const clearCart = useCallback(() => {
    setLines([]);
  }, []);

  const reconcileWithItems = useCallback((items: PublicMenuItem[]): number => {
    const current = linesRef.current;
    if (current.length === 0) return 0;
    const { lines: next, removedCount } = reconcileCartWithMenu(current, items);
    if (removedCount > 0 || next.length !== current.length) {
      linesRef.current = next;
      setLines(next);
    }
    return removedCount;
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      slug,
      lines,
      hydrated,
      getLine,
      addOne,
      decrementOne,
      upsertLine,
      setLineNote,
      removeLine,
      clearCart,
      reconcileWithItems,
    }),
    [
      slug,
      lines,
      hydrated,
      getLine,
      addOne,
      decrementOne,
      upsertLine,
      setLineNote,
      removeLine,
      clearCart,
      reconcileWithItems,
    ]
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
