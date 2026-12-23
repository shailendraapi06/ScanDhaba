import type { AdminOrderErrorCode } from "@/types/database";

const KNOWN_CODES: AdminOrderErrorCode[] = [
  "FORBIDDEN",
  "NOT_FOUND",
  "STALE",
  "INVALID_STATUS",
  "INVALID_TRANSITION",
  "INVALID_METHOD",
  "INVALID_AMOUNT",
  "INVALID_ACTION",
  "SESSION_CLOSED",
  "AMOUNT_EXCEEDS_BALANCE",
  "NOTHING_DUE",
  "ORDERS_NOT_SERVED",
  "PENDING_PAYMENT",
  "NOT_PAID",
  "ALREADY_RESOLVED",
  "ALREADY_CLOSED",
  "INVALID_REQUEST",
];

const ERROR_MESSAGES: Record<AdminOrderErrorCode, string> = {
  FORBIDDEN: "You do not have permission to update this restaurant's orders.",
  NOT_FOUND: "This order or table could not be found. Please refresh.",
  STALE:
    "This order was just updated by someone else. The screen has been refreshed.",
  INVALID_STATUS: "Invalid order status requested.",
  INVALID_TRANSITION:
    "This order cannot move to that status right now. The screen has been refreshed.",
  INVALID_METHOD: "Invalid payment method selected.",
  INVALID_AMOUNT: "Please enter a valid payment amount greater than ₹0.",
  INVALID_ACTION: "Invalid payment action requested.",
  SESSION_CLOSED: "This table is already closed.",
  AMOUNT_EXCEEDS_BALANCE:
    "Payment amount cannot be more than the balance due.",
  NOTHING_DUE: "There is no balance due on this table.",
  ORDERS_NOT_SERVED:
    "Some orders are not served or cancelled yet. Serve them first or use Close anyway.",
  PENDING_PAYMENT:
    "A customer UPI payment is still waiting for verification. Confirm or reject it first.",
  NOT_PAID:
    "This table still has an unpaid balance. Collect payment first or use Close anyway.",
  ALREADY_RESOLVED: "This payment was already handled.",
  ALREADY_CLOSED: "This table is already closed.",
  INVALID_REQUEST: "Please check your input and try again.",
  UNKNOWN: "Something went wrong. Please try again.",
};

/**
 * Extracts a known AdminOrderErrorCode from a PostgreSQL/PostgREST error message.
 */
export function parseAdminOrderErrorCode(rawMessage?: string | null): AdminOrderErrorCode {
  if (!rawMessage) return "UNKNOWN";
  const trimmed = rawMessage.trim();
  for (const code of KNOWN_CODES) {
    if (trimmed === code || trimmed.includes(code)) {
      return code;
    }
  }
  return "UNKNOWN";
}

export function getAdminOrderErrorMessage(code: AdminOrderErrorCode): string {
  return ERROR_MESSAGES[code] ?? ERROR_MESSAGES.UNKNOWN;
}
