const JUST_PLACED_PREFIX = "scandhaba_just_placed:";

/**
 * Sets a tiny one-time flag right after placing an order so Screen 3 displays
 * the dismissible "Order #X placed" banner using the latest order_no from the API.
 */
export function markJustPlacedOrder(slug: string): void {
  try {
    window.sessionStorage.setItem(`${JUST_PLACED_PREFIX}${slug}`, "1");
  } catch {
    // Ignore storage errors (private mode).
  }
}

/**
 * Reads and immediately clears the one-time "just placed" flag.
 */
export function consumeJustPlacedOrder(slug: string): boolean {
  try {
    const key = `${JUST_PLACED_PREFIX}${slug}`;
    const value = window.sessionStorage.getItem(key);
    if (value) {
      window.sessionStorage.removeItem(key);
      return true;
    }
    return false;
  } catch {
    return false;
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
