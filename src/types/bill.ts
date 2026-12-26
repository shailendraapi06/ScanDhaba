import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/status";
import type { TaxLabel } from "@/types/database";

export type BillSize = "thermal80" | "thermal58" | "a4";

export type BillPaymentStatus = "unpaid" | "part_paid" | "paid" | "no_charge";

export interface BillRestaurantInfo {
  name: string;
  address: string | null;
  phone: string | null;
  logo_url: string | null;
  gstin: string | null;
  fssai: string | null;
  bill_footer: string | null;
  tax_label: TaxLabel;
  show_gst_split: boolean;
  tax_percent: number;
}

export interface BillLineItem {
  name: string;
  unit_price_paise: number;
  quantity: number;
  amount_paise: number;
}

export interface BillTotals {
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

export interface BillData {
  label: string;
  status: "open" | "closed";
  opened_at: string;
  closed_at: string | null;
  table_label: string;
  restaurant: BillRestaurantInfo;
  lines: BillLineItem[];
  totals: BillTotals;
}

export interface AdminBillOrderItem {
  name: string;
  quantity: number;
  unit_price_paise: number;
  note: string | null;
}

export interface AdminBillOrder {
  order_no: number;
  status: OrderStatus;
  created_at: string;
  note: string | null;
  total_paise: number;
  items: AdminBillOrderItem[];
}

export interface AdminBillPayment {
  method: PaymentMethod;
  status: PaymentStatus;
  amount_paise: number;
  confirmed_at: string | null;
  created_at: string;
}

export interface AdminBillDetail extends BillData {
  session_id: string;
  restaurant: BillRestaurantInfo & {
    tax_enabled: boolean;
    prices_include_tax: boolean;
  };
  orders: AdminBillOrder[];
  payments: AdminBillPayment[];
}

/**
 * Exact raw JSON shape returned by the admin_bill_detail(uuid) RPC.
 */
export interface AdminBillDetailRpcResponse {
  bill: {
    session_id: string;
    label: string;
    status: "open" | "closed";
    opened_at: string;
    closed_at: string | null;
    table_label: string;
  };
  restaurant: BillRestaurantInfo & {
    tax_enabled: boolean;
    prices_include_tax: boolean;
  };
  lines: BillLineItem[];
  orders: AdminBillOrder[];
  totals: BillTotals;
  payments: AdminBillPayment[];
}
