import type { OrderStatus } from "@/lib/status";
import type { BillPaymentStatus } from "@/types/bill";

export type HistoryTab = "bills" | "orders";
export type HistorySessionStatusFilter = "all" | "open" | "closed";
export type HistoryPaymentFilter = "all" | "paid" | "unpaid";
export type HistoryMethodFilter = "all" | "cash" | "upi";
export type HistoryOrderStatusFilter = "all" | OrderStatus;

export type HistoryErrorCode =
  | "FORBIDDEN"
  | "INVALID_RANGE"
  | "RANGE_TOO_LARGE"
  | "INVALID_FILTER"
  | "UNKNOWN";

export interface HistoryQueryState {
  tab: HistoryTab;
  from: string;
  to: string;
  status: HistorySessionStatusFilter | HistoryOrderStatusFilter;
  payment: HistoryPaymentFilter;
  method: HistoryMethodFilter;
  table: string;
  page: number;
}

export interface HistoryBillsRow {
  session_id: string;
  bill_label: string;
  business_date: string;
  opened_at: string;
  closed_at: string | null;
  status: "open" | "closed";
  table_label: string;
  orders_count: number;
  order_numbers: number[];
  items_count: number;
  items_summary: string | null;
  subtotal_paise: number;
  service_paise: number;
  tax_paise: number;
  bill_paise: number;
  paid_paise: number;
  cash_paise: number;
  upi_paise: number;
  balance_paise: number;
  payment_status: BillPaymentStatus;
}

export interface HistoryBillsTotals {
  bills_count: number;
  bills_total_paise: number;
  paid_total_paise: number;
  cash_total_paise: number;
  upi_total_paise: number;
  unpaid_total_paise: number;
}

export interface HistoryOrdersRow {
  order_id: string;
  order_no: number;
  bill_label: string;
  session_id: string;
  table_label: string;
  created_at: string;
  status: OrderStatus;
  items_summary: string;
  total_paise: number;
}

export interface HistoryOrdersTotals {
  matching_count: number;
  counted_count: number;
  counted_total_paise: number;
}

export interface DailySummaryRow {
  business_date: string;
  bills_count: number;
  orders_count: number;
  bills_total_paise: number;
  service_paise: number;
  tax_paise: number;
  cash_paise: number;
  upi_paise: number;
  unpaid_paise: number;
}

export interface HistoryTableOption {
  id: string;
  label: string;
}
