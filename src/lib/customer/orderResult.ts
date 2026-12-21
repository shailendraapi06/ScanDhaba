import type { OrderStatus } from "@/lib/status";

/**
 * Temporary sessionStorage handoff from Screen 2 (Review) to the Screen 3 stub.
 * TODO (M9): Replace this with live GET /api/public/session polling on Screen 3.
 */
export interface PlacedOrderSnapshot {
  order_no: number;
  status: OrderStatus;
  total_paise: number;
  placedAt: string;
}

const KEY_PREFIX = "scandhaba_last_order:";

export function savePlacedOrderSnapshot(
  slug: string,
  snapshot: PlacedOrderSnapshot
): void {
  try {
    window.sessionStorage.setItem(
      `${KEY_PREFIX}${slug}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage errors (private mode).
  }
}

export function loadPlacedOrderSnapshot(
  slug: string
): PlacedOrderSnapshot | null {
  try {
    const raw = window.sessionStorage.getItem(`${KEY_PREFIX}${slug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlacedOrderSnapshot>;
    if (
      typeof parsed.order_no !== "number" ||
      typeof parsed.status !== "string" ||
      typeof parsed.total_paise !== "number" ||
      typeof parsed.placedAt !== "string"
    ) {
      return null;
    }
    return {
      order_no: parsed.order_no,
      status: parsed.status as OrderStatus,
      total_paise: parsed.total_paise,
      placedAt: parsed.placedAt,
    };
  } catch {
    return null;
  }
}

const CONTACT_KEY_PREFIX = "scandhaba_contact:";

export interface SavedCustomerContact {
  name: string;
  phone: string;
}

export function loadSavedContact(slug: string): SavedCustomerContact {
  try {
    const raw = window.localStorage.getItem(`${CONTACT_KEY_PREFIX}${slug}`);
    if (!raw) return { name: "", phone: "" };
    const parsed = JSON.parse(raw) as Partial<SavedCustomerContact>;
    return {
      name: typeof parsed.name === "string" ? parsed.name.slice(0, 60) : "",
      phone: typeof parsed.phone === "string" ? parsed.phone.slice(0, 20) : "",
    };
  } catch {
    return { name: "", phone: "" };
  }
}

export function saveCustomerContact(
  slug: string,
  contact: SavedCustomerContact
): void {
  try {
    const name = contact.name.trim().slice(0, 60);
    const phone = contact.phone.trim().slice(0, 20);
    if (!name && !phone) {
      window.localStorage.removeItem(`${CONTACT_KEY_PREFIX}${slug}`);
      return;
    }
    window.localStorage.setItem(
      `${CONTACT_KEY_PREFIX}${slug}`,
      JSON.stringify({ name, phone })
    );
  } catch {
    // Ignore storage errors.
  }
}
