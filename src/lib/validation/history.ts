import { z } from "zod";
import { isValidDateString } from "@/lib/timezone";
import type {
  HistoryErrorCode,
  HistoryMethodFilter,
  HistoryOrderStatusFilter,
  HistoryPaymentFilter,
  HistoryQueryState,
  HistorySessionStatusFilter,
  HistoryTab,
} from "@/types/history";

export const HISTORY_PAGE_SIZE = 25;

export const historyTabSchema = z.enum(["bills", "orders"]);
export const historySessionStatusSchema = z.enum(["all", "open", "closed"]);
export const historyOrderStatusSchema = z.enum([
  "all",
  "pending_approval",
  "new",
  "preparing",
  "served",
  "cancelled",
]);
export const historyPaymentSchema = z.enum(["all", "paid", "unpaid"]);
export const historyMethodSchema = z.enum(["all", "cash", "upi"]);
export const historyTableSchema = z.string().uuid();
export const historyDateSchema = z
  .string()
  .refine((val) => isValidDateString(val), "Invalid date");

function firstParam(
  value: string | string[] | undefined
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

/**
 * Safely parses URL search parameters for /admin/history.
 * Invalid or missing values always fall back to safe defaults and never throw.
 */
export function parseHistorySearchParams(
  raw: Record<string, string | string[] | undefined>,
  defaultBusinessDate: string
): HistoryQueryState {
  const tabParsed = historyTabSchema.safeParse(firstParam(raw.tab));
  const tab: HistoryTab = tabParsed.success ? tabParsed.data : "bills";

  const fromParsed = historyDateSchema.safeParse(firstParam(raw.from));
  const toParsed = historyDateSchema.safeParse(firstParam(raw.to));
  const from = fromParsed.success ? fromParsed.data : defaultBusinessDate;
  const to = toParsed.success ? toParsed.data : defaultBusinessDate;

  const rawStatus = firstParam(raw.status);
  let status: HistorySessionStatusFilter | HistoryOrderStatusFilter = "all";
  if (tab === "orders") {
    const parsed = historyOrderStatusSchema.safeParse(rawStatus);
    status = parsed.success ? parsed.data : "all";
  } else {
    const parsed = historySessionStatusSchema.safeParse(rawStatus);
    status = parsed.success ? parsed.data : "all";
  }

  const paymentParsed = historyPaymentSchema.safeParse(firstParam(raw.payment));
  const payment: HistoryPaymentFilter = paymentParsed.success
    ? paymentParsed.data
    : "all";

  const methodParsed = historyMethodSchema.safeParse(firstParam(raw.method));
  const method: HistoryMethodFilter = methodParsed.success
    ? methodParsed.data
    : "all";

  const tableRaw = firstParam(raw.table);
  const tableParsed = tableRaw ? historyTableSchema.safeParse(tableRaw) : null;
  const table = tableParsed?.success ? tableParsed.data : "";

  const pageRaw = firstParam(raw.page);
  const pageNum = pageRaw ? Number.parseInt(pageRaw, 10) : 1;
  const page = Number.isFinite(pageNum) && pageNum >= 1 ? pageNum : 1;

  return {
    tab,
    from,
    to,
    status,
    payment,
    method,
    table,
    page,
  };
}

/**
 * Serializes HistoryQueryState into a clean bookmarkable query string.
 */
export function buildHistoryHref(
  state: Partial<HistoryQueryState> & Pick<HistoryQueryState, "tab" | "from" | "to">
): string {
  const params = new URLSearchParams();
  params.set("tab", state.tab);
  params.set("from", state.from);
  params.set("to", state.to);

  if (state.status && state.status !== "all") {
    params.set("status", state.status);
  }
  if (state.tab === "bills") {
    if (state.payment && state.payment !== "all") {
      params.set("payment", state.payment);
    }
    if (state.method && state.method !== "all") {
      params.set("method", state.method);
    }
  }
  if (state.table) {
    params.set("table", state.table);
  }
  if (state.page && state.page > 1) {
    params.set("page", String(state.page));
  }

  return `/admin/history?${params.toString()}`;
}

const KNOWN_CODES: HistoryErrorCode[] = [
  "FORBIDDEN",
  "INVALID_RANGE",
  "RANGE_TOO_LARGE",
  "INVALID_FILTER",
];

export function parseHistoryErrorCode(
  rawMessage?: string | null
): HistoryErrorCode {
  if (!rawMessage) return "UNKNOWN";
  const trimmed = rawMessage.trim();
  for (const code of KNOWN_CODES) {
    if (trimmed === code || trimmed.includes(code)) {
      return code;
    }
  }
  return "UNKNOWN";
}

export function getHistoryErrorMessage(code: HistoryErrorCode): string {
  switch (code) {
    case "FORBIDDEN":
      return "You do not have permission to view history for this restaurant.";
    case "INVALID_RANGE":
      return "The start date must be on or before the end date.";
    case "RANGE_TOO_LARGE":
      return "Please pick a date range of 366 days or less.";
    case "INVALID_FILTER":
      return "One or more selected filters are not valid. Try clearing filters.";
    default:
      return "Could not load history right now. Please try again.";
  }
}
