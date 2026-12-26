/**
 * Pure CSV formatting helpers (zero dependencies).
 * Shared by bills and daily summary CSV exports.
 */

export const CSV_BOM = "\uFEFF";

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;
const NEEDS_QUOTING_RE = /[,"\r\n]/;

/**
 * Converts a value into a spreadsheet-safe CSV text cell.
 * - Null/undefined become an empty string.
 * - Strings starting with =, +, -, @, tab, or CR are prefixed with "'"
 *   to prevent spreadsheet formula execution.
 * - Values containing commas, double quotes, CR, or LF are RFC 4180 quoted.
 */
export function csvText(value: unknown): string {
  if (value === null || value === undefined) return "";
  const raw = String(value);
  const safe = FORMULA_PREFIX_RE.test(raw) ? `'${raw}` : raw;
  if (NEEDS_QUOTING_RE.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Formats integer paise as an exact decimal rupee string with no symbol
 * or thousands separator (e.g. 36750 -> "367.50", 5 -> "0.05", 0 -> "0.00").
 * Uses BigInt integer arithmetic only — never floats, never formula-prefixed.
 */
export function csvMoney(
  paise: number | string | bigint | null | undefined
): string {
  if (paise === null || paise === undefined) return "0.00";

  let amount: bigint;
  if (typeof paise === "bigint") {
    amount = paise;
  } else if (typeof paise === "number") {
    if (!Number.isFinite(paise)) return "0.00";
    amount = BigInt(Math.trunc(paise));
  } else {
    const trimmed = paise.trim();
    if (!/^-?\d+$/.test(trimmed)) return "0.00";
    amount = BigInt(trimmed);
  }

  const isNegative = amount < BigInt(0);
  const abs = isNegative ? -amount : amount;
  const hundred = BigInt(100);
  const rupees = abs / hundred;
  const remainder = abs % hundred;
  const fraction = String(remainder).padStart(2, "0");

  return `${isNegative ? "-" : ""}${rupees.toString()}.${fraction}`;
}

/**
 * Formats a count or integer value as a plain base-10 integer string.
 */
export function csvInt(
  value: number | string | bigint | null | undefined
): string {
  if (value === null || value === undefined) return "0";
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "0";
    return String(Math.trunc(value));
  }
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) return "0";
  return trimmed;
}

/**
 * Joins pre-formatted CSV cells with commas and appends CRLF (\r\n).
 */
export function csvRow(cells: readonly string[]): string {
  return `${cells.join(",")}\r\n`;
}

/**
 * Shared human-readable labels for session status values.
 */
export function formatSessionStatusLabel(status: string): string {
  switch (status) {
    case "open":
      return "Open";
    case "closed":
      return "Closed";
    default:
      return status;
  }
}

/**
 * Shared human-readable labels for bill payment status values.
 */
export function formatPaymentStatusLabel(status: string): string {
  switch (status) {
    case "paid":
      return "Paid";
    case "part_paid":
      return "Part paid";
    case "unpaid":
      return "Unpaid";
    case "no_charge":
      return "No charge";
    default:
      return status;
  }
}
