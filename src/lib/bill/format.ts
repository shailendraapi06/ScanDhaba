import { formatBillDateTimeIst } from "@/lib/timezone";
import type { OrderStatus } from "@/lib/status";
import type { BillData, BillLineItem, BillPaymentStatus } from "@/types/bill";

export type BillTaxMode = "none" | "added" | "included" | "mixed";

export interface BillDisplayTaxRow {
  label: string;
  amount_paise: number;
  informational: boolean;
}

export interface BillDisplayPaymentRow {
  label: string;
  amount_paise: number;
  tone: "normal" | "due";
}

export type BillStamp = "PAID" | "PART PAID" | "UNPAID" | null;

export interface BillView {
  label: string;
  dateTimeLabel: string;
  tableLabel: string;
  isProvisional: boolean;
  restaurant: {
    name: string;
    address: string | null;
    phone: string | null;
    logoUrl: string | null;
    gstin: string | null;
    fssai: string | null;
    footer: string | null;
  };
  lines: BillLineItem[];
  subtotalPaise: number;
  servicePaise: number;
  taxMode: BillTaxMode;
  taxRows: BillDisplayTaxRow[];
  billPaise: number;
  paymentRows: BillDisplayPaymentRow[];
  stamp: BillStamp;
}

/**
 * Formats a bill label identically to SQL public.bill_label(prefix, no):
 * e.g. ("SD", 123) -> "SD-000123".
 */
export function formatBillLabel(prefix: string, no: number): string {
  const safePrefix = prefix.trim() || "SD";
  const safeNo = Math.max(0, Math.trunc(no));
  return `${safePrefix}-${String(safeNo).padStart(6, "0")}`;
}

export interface MergeableOrderInput {
  status: OrderStatus;
  created_at: string;
  items: ReadonlyArray<{
    name: string;
    quantity: number;
    unit_price_paise: number;
  }>;
}

/**
 * Builds receipt lines from counted orders (excludes 'cancelled' and 'pending_approval').
 * Merges items with identical (name, unit_price_paise) and orders by earliest order time,
 * then name, then unit price.
 */
export function mergeBillLines(
  orders: ReadonlyArray<MergeableOrderInput>
): BillLineItem[] {
  const buckets = new Map<
    string,
    {
      name: string;
      unit_price_paise: number;
      quantity: number;
      firstOrderMs: number;
      firstOrderIso: string;
    }
  >();

  for (const order of orders) {
    if (order.status === "cancelled" || order.status === "pending_approval") {
      continue;
    }
    const orderMs = Date.parse(order.created_at);
    const safeOrderMs = Number.isNaN(orderMs) ? Number.MAX_SAFE_INTEGER : orderMs;

    for (const item of order.items) {
      const key = JSON.stringify([item.name, item.unit_price_paise]);
      const existing = buckets.get(key);
      if (existing) {
        existing.quantity += item.quantity;
        if (safeOrderMs < existing.firstOrderMs) {
          existing.firstOrderMs = safeOrderMs;
          existing.firstOrderIso = order.created_at;
        }
      } else {
        buckets.set(key, {
          name: item.name,
          unit_price_paise: item.unit_price_paise,
          quantity: item.quantity,
          firstOrderMs: safeOrderMs,
          firstOrderIso: order.created_at,
        });
      }
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => {
      if (a.firstOrderMs !== b.firstOrderMs) {
        return a.firstOrderMs - b.firstOrderMs;
      }
      if (a.firstOrderIso !== b.firstOrderIso) {
        return a.firstOrderIso.localeCompare(b.firstOrderIso);
      }
      const nameCmp = a.name.localeCompare(b.name);
      if (nameCmp !== 0) return nameCmp;
      return a.unit_price_paise - b.unit_price_paise;
    })
    .map((entry) => ({
      name: entry.name,
      unit_price_paise: entry.unit_price_paise,
      quantity: entry.quantity,
      amount_paise: entry.quantity * entry.unit_price_paise,
    }));
}

function formatPercentCompact(percent: number): string {
  if (!Number.isFinite(percent) || percent <= 0) return "";
  const rounded = Math.round(percent * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : String(rounded)}%`;
}

function resolveStamp(status: BillPaymentStatus): BillStamp {
  switch (status) {
    case "paid":
      return "PAID";
    case "part_paid":
      return "PART PAID";
    case "unpaid":
      return "UNPAID";
    case "no_charge":
      return null;
  }
}

/**
 * Pure display model builder for BillSheet. Keeps integer paise throughout and
 * guarantees the Total stays authoritative in added, included, and mixed tax modes.
 */
export function buildBillView(data: BillData): BillView {
  const { totals, restaurant } = data;
  const { subtotal_paise, service_paise, tax_paise, bill_paise } = totals;

  let taxMode: BillTaxMode = "none";
  const taxRows: BillDisplayTaxRow[] = [];

  if (tax_paise > 0) {
    if (bill_paise === subtotal_paise + service_paise + tax_paise) {
      taxMode = "added";
    } else if (bill_paise === subtotal_paise + service_paise) {
      taxMode = "included";
    } else {
      taxMode = "mixed";
    }

    const informational = taxMode === "included";
    const prefixWord = informational ? "Includes " : "";

    if (restaurant.show_gst_split) {
      const cgstPaise = Math.floor(tax_paise / 2);
      const sgstPaise = tax_paise - cgstPaise;
      const halfPctText = formatPercentCompact(restaurant.tax_percent / 2);
      const pctSuffix = halfPctText ? ` ${halfPctText}` : "";

      taxRows.push({
        label: `${prefixWord}CGST${pctSuffix}`,
        amount_paise: cgstPaise,
        informational,
      });
      taxRows.push({
        label: `${prefixWord}SGST${pctSuffix}`,
        amount_paise: sgstPaise,
        informational,
      });
    } else {
      const baseLabel = restaurant.tax_label === "GST" ? "GST" : "Tax";
      taxRows.push({
        label: `${prefixWord}${baseLabel}`,
        amount_paise: tax_paise,
        informational,
      });
    }
  }

  const paymentRows: BillDisplayPaymentRow[] = [];
  if (totals.cash_paise > 0) {
    paymentRows.push({
      label: "Cash",
      amount_paise: totals.cash_paise,
      tone: "normal",
    });
  }
  if (totals.upi_paise > 0) {
    paymentRows.push({
      label: "UPI",
      amount_paise: totals.upi_paise,
      tone: "normal",
    });
  }
  if (totals.balance_paise > 0) {
    paymentRows.push({
      label: "Balance due",
      amount_paise: totals.balance_paise,
      tone: "due",
    });
  }

  const displayTimestamp = data.closed_at ?? data.opened_at;

  return {
    label: data.label,
    dateTimeLabel: formatBillDateTimeIst(displayTimestamp),
    tableLabel: data.table_label,
    isProvisional: data.status === "open",
    restaurant: {
      name: restaurant.name,
      address: restaurant.address?.trim() || null,
      phone: restaurant.phone?.trim() || null,
      logoUrl: restaurant.logo_url?.trim() || null,
      gstin: restaurant.gstin?.trim() || null,
      fssai: restaurant.fssai?.trim() || null,
      footer: restaurant.bill_footer?.trim() || null,
    },
    lines: data.lines,
    subtotalPaise: subtotal_paise,
    servicePaise: service_paise,
    taxMode,
    taxRows,
    billPaise: bill_paise,
    paymentRows,
    stamp: resolveStamp(totals.payment_status),
  };
}
