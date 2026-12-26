import { z } from "zod";
import { isValidDateString } from "@/lib/timezone";
import type {
  HistoryMethodFilter,
  HistoryPaymentFilter,
  HistorySessionStatusFilter,
} from "@/types/history";

export const EXPORT_MAX_BILLS = 20000;
export const EXPORT_PAGE_SIZE = 100;
export const EXPORT_MAX_PAGES = 210;
export const EXPORT_MAX_DAYS = 366;

export const BILLS_CSV_HEADERS = [
  "Bill No",
  "Business Date",
  "Opened At",
  "Closed At",
  "Table",
  "Status",
  "Orders",
  "Order Numbers",
  "Items",
  "Subtotal",
  "Service Charge",
  "Tax",
  "Bill Total",
  "Cash Paid",
  "UPI Paid",
  "Balance",
  "Payment Status",
] as const;

export const DAILY_CSV_HEADERS = [
  "Business Date",
  "Bills",
  "Orders",
  "Bills Total",
  "Service Charge",
  "Tax",
  "Cash",
  "UPI",
  "Unpaid",
] as const;

const exportDateSchema = z
  .string()
  .trim()
  .refine((val) => isValidDateString(val), "Invalid date");

const sessionStatusSchema = z.enum(["all", "open", "closed"]);
const paymentSchema = z.enum(["all", "paid", "unpaid"]);
const methodSchema = z.enum(["all", "cash", "upi"]);
const uuidSchema = z.string().uuid();

export type ExportValidationErrorCode =
  | "INVALID_RANGE"
  | "RANGE_TOO_LARGE"
  | "INVALID_FILTER";

export interface ExportDateRange {
  from: string;
  to: string;
}

export interface BillsExportFilters extends ExportDateRange {
  status: HistorySessionStatusFilter;
  payment: HistoryPaymentFilter;
  method: HistoryMethodFilter;
  tableId: string | null;
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ExportValidationErrorCode; message: string };

/**
 * Returns the calendar day difference (to - from) in whole days for valid YYYY-MM-DD strings.
 */
export function getDateDiffDays(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.floor((toUtc - fromUtc) / 86_400_000);
}

/**
 * Validates export from/to dates:
 * - Both must be valid calendar YYYY-MM-DD dates.
 * - from must be <= to.
 * - Inclusive day count must be <= 366 (i.e. to - from < 366).
 */
export function validateExportDateRange(
  rawFrom: string | null | undefined,
  rawTo: string | null | undefined
): ValidationResult<ExportDateRange> {
  const fromParsed = exportDateSchema.safeParse(rawFrom ?? "");
  const toParsed = exportDateSchema.safeParse(rawTo ?? "");

  if (!fromParsed.success || !toParsed.success) {
    return {
      ok: false,
      code: "INVALID_RANGE",
      message: "Please choose valid start and end dates.",
    };
  }

  const from = fromParsed.data;
  const to = toParsed.data;
  const diffDays = getDateDiffDays(from, to);

  if (diffDays < 0) {
    return {
      ok: false,
      code: "INVALID_RANGE",
      message: "The start date must be on or before the end date.",
    };
  }

  // Inclusive count > 366 means (to - from) >= 366 (matches migration 012 history_window).
  if (diffDays >= EXPORT_MAX_DAYS) {
    return {
      ok: false,
      code: "RANGE_TOO_LARGE",
      message: "Please pick a date range of 366 days or less.",
    };
  }

  return { ok: true, data: { from, to } };
}

/**
 * Validates query parameters for the Bills CSV export and precheck.
 */
export function parseBillsExportParams(input: {
  from?: string | null;
  to?: string | null;
  status?: string | null;
  payment?: string | null;
  method?: string | null;
  table?: string | null;
}): ValidationResult<BillsExportFilters> {
  const range = validateExportDateRange(input.from, input.to);
  if (!range.ok) return range;

  const statusParsed = sessionStatusSchema.safeParse(input.status ?? "all");
  const status: HistorySessionStatusFilter = statusParsed.success
    ? statusParsed.data
    : "all";

  const paymentParsed = paymentSchema.safeParse(input.payment ?? "all");
  const payment: HistoryPaymentFilter = paymentParsed.success
    ? paymentParsed.data
    : "all";

  const methodParsed = methodSchema.safeParse(input.method ?? "all");
  const method: HistoryMethodFilter = methodParsed.success
    ? methodParsed.data
    : "all";

  const rawTable = (input.table ?? "").trim();
  let tableId: string | null = null;
  if (rawTable.length > 0) {
    const tableParsed = uuidSchema.safeParse(rawTable);
    if (!tableParsed.success) {
      return {
        ok: false,
        code: "INVALID_FILTER",
        message: "The selected table filter is not valid.",
      };
    }
    tableId = tableParsed.data;
  }

  return {
    ok: true,
    data: {
      from: range.data.from,
      to: range.data.to,
      status,
      payment,
      method,
      tableId,
    },
  };
}

/**
 * Validates query parameters for the Daily summary CSV export.
 * Only from and to are used; all other filters are ignored.
 */
export function parseDailyExportParams(input: {
  from?: string | null;
  to?: string | null;
}): ValidationResult<ExportDateRange> {
  return validateExportDateRange(input.from, input.to);
}

export function buildBillsExportFilename(from: string, to: string): string {
  return `scandhaba-bills_${from}_to_${to}.csv`;
}

export function buildDailyExportFilename(from: string, to: string): string {
  return `scandhaba-daily_${from}_to_${to}.csv`;
}
