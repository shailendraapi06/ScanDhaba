import {
  CART_MAX_LINES,
  CART_MAX_QTY,
  ITEM_NOTE_MAX_LENGTH,
} from "@/lib/validation/public";
import type { PublicMenuItem } from "@/types/public";

export interface CartLine {
  menu_item_id: string;
  quantity: number;
  note: string;
}

const CART_KEY_PREFIX = "scandhaba_cart:";

function cartStorageKey(slug: string): string {
  return `${CART_KEY_PREFIX}${slug}`;
}

export function clampQuantity(qty: number): number {
  if (!Number.isFinite(qty)) return 1;
  return Math.max(1, Math.min(CART_MAX_QTY, Math.floor(qty)));
}

export function sanitizeNote(note: string): string {
  return note.trim().slice(0, ITEM_NOTE_MAX_LENGTH);
}

/**
 * Safely normalizes arbitrary cart data into at most CART_MAX_LINES unique lines
 * with quantities clamped to 1..CART_MAX_QTY and notes capped at ITEM_NOTE_MAX_LENGTH.
 */
export function normalizeCartLines(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];

  const merged = new Map<string, CartLine>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<CartLine>;
    if (typeof item.menu_item_id !== "string" || item.menu_item_id.length === 0) {
      continue;
    }
    const qty = Number(item.quantity);
    if (!Number.isFinite(qty) || qty <= 0) continue;

    const note = typeof item.note === "string" ? sanitizeNote(item.note) : "";
    const existing = merged.get(item.menu_item_id);
    if (existing) {
      existing.quantity = clampQuantity(existing.quantity + qty);
      if (note) existing.note = note;
    } else if (merged.size < CART_MAX_LINES) {
      merged.set(item.menu_item_id, {
        menu_item_id: item.menu_item_id,
        quantity: clampQuantity(qty),
        note,
      });
    }
  }

  return Array.from(merged.values());
}

export function loadStoredCart(slug: string): CartLine[] {
  try {
    const raw = window.localStorage.getItem(cartStorageKey(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return normalizeCartLines(parsed);
  } catch {
    return [];
  }
}

export function saveStoredCart(slug: string, lines: CartLine[]): void {
  try {
    if (lines.length === 0) {
      window.localStorage.removeItem(cartStorageKey(slug));
    } else {
      window.localStorage.setItem(cartStorageKey(slug), JSON.stringify(lines));
    }
  } catch {
    // Ignore storage errors (private mode / quota).
  }
}

/**
 * Reconciles cart lines against the latest fetched menu items:
 * - Removes items that no longer exist or are out of stock.
 * - Clamps quantities to 1..20 and limits to 50 lines.
 */
export function reconcileCartWithMenu(
  lines: CartLine[],
  items: PublicMenuItem[]
): { lines: CartLine[]; removedCount: number } {
  const availableIds = new Set(
    items.filter((item) => item.is_available).map((item) => item.id)
  );

  const kept: CartLine[] = [];
  let removedCount = 0;

  for (const line of lines) {
    if (!availableIds.has(line.menu_item_id)) {
      removedCount += 1;
      continue;
    }
    if (kept.length >= CART_MAX_LINES) {
      removedCount += 1;
      continue;
    }
    kept.push({
      menu_item_id: line.menu_item_id,
      quantity: clampQuantity(line.quantity),
      note: sanitizeNote(line.note),
    });
  }

  return { lines: kept, removedCount };
}

/**
 * Computes total quantity and subtotal in integer paise from latest menu prices.
 */
export function computeCartTotals(
  lines: CartLine[],
  items: PublicMenuItem[]
): { totalQty: number; subtotalPaise: number } {
  const priceMap = new Map<string, number>();
  for (const item of items) {
    priceMap.set(item.id, item.price_paise);
  }

  let totalQty = 0;
  let subtotalPaise = 0;

  for (const line of lines) {
    const unitPrice = priceMap.get(line.menu_item_id);
    if (unitPrice === undefined) continue;
    totalQty += line.quantity;
    subtotalPaise += unitPrice * line.quantity;
  }

  return { totalQty, subtotalPaise };
}
