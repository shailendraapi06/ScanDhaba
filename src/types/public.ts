import type { OrderStatus, PaymentMethod, PaymentState } from "@/lib/status";
import type {
  MenuCategoryRow,
  MenuItemRow,
  RestaurantRow,
  RestaurantSettingsRow,
} from "@/types/database";

export type PublicRestaurant = Pick<
  RestaurantRow,
  "name" | "slug" | "logo_url"
>;

export interface PublicTable {
  label: string;
}

export type PublicSettings = Pick<
  RestaurantSettingsRow,
  | "accept_orders"
  | "online_payment_enabled"
  | "counter_payment_enabled"
  | "tax_enabled"
  | "tax_percent"
  | "prices_include_tax"
  | "service_charge_percent"
  | "require_approval"
>;

export type PublicCategory = Pick<
  MenuCategoryRow,
  "id" | "name" | "sort_order"
>;

export type PublicMenuItem = Pick<
  MenuItemRow,
  | "id"
  | "category_id"
  | "name"
  | "description"
  | "price_paise"
  | "image_url"
  | "is_veg"
  | "is_popular"
  | "is_available"
  | "sort_order"
>;

export interface PublicSessionSummary {
  bill_paise: number;
  paid_paise: number;
  balance_paise: number;
  payment_status: PaymentState;
}

export interface PublicMenuResponse {
  restaurant: PublicRestaurant;
  table: PublicTable;
  settings: PublicSettings;
  categories: PublicCategory[];
  items: PublicMenuItem[];
  session: PublicSessionSummary | null;
}

export interface PlaceOrderItemPayload {
  menu_item_id: string;
  quantity: number;
  note?: string | null;
}

export interface PlaceOrderRequest {
  slug: string;
  t: string;
  items: PlaceOrderItemPayload[];
  note?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
}

export interface PlaceOrderResponse {
  order_no: number;
  status: OrderStatus;
  subtotal_paise: number;
  tax_paise: number;
  service_paise: number;
  total_paise: number;
  session: PublicSessionSummary;
}

export type PublicPaymentClaimState = "none" | "pending" | "rejected";

export interface PublicSessionOrderItem {
  name: string;
  quantity: number;
  unit_price_paise: number;
  note: string | null;
}

export interface PublicSessionOrder {
  order_no: number;
  status: OrderStatus;
  created_at: string;
  note: string | null;
  items: PublicSessionOrderItem[];
  subtotal_paise: number;
  tax_paise: number;
  service_paise: number;
  total_paise: number;
}

export interface PublicSessionBillRestaurant {
  name: string;
  address: string | null;
  phone: string | null;
  logo_url: string | null;
  gstin: string | null;
  fssai: string | null;
  bill_footer: string | null;
  tax_label: "Tax" | "GST";
  show_gst_split: boolean;
  tax_percent: number;
}

export interface PublicSessionBill {
  label: string;
  opened_at: string;
  cash_paise: number;
  upi_paise: number;
  restaurant: PublicSessionBillRestaurant;
}

export interface PublicActiveSession {
  opened_at: string;
  orders: PublicSessionOrder[];
  bill_paise: number;
  paid_paise: number;
  balance_paise: number;
  payment_status: PaymentState;
  payment_claim: PublicPaymentClaimState;
  paid_methods: PaymentMethod[];
  bill: PublicSessionBill;
}

export interface PublicUpiPayload {
  link: string;
  upi_id: string;
}

export interface PublicSessionResponse {
  restaurant: {
    name: string;
  };
  table: PublicTable;
  settings: Pick<
    RestaurantSettingsRow,
    "accept_orders" | "online_payment_enabled" | "counter_payment_enabled"
  >;
  session: PublicActiveSession | null;
  upi: PublicUpiPayload | null;
}

export interface ClaimUpiRequest {
  slug: string;
  t: string;
}

export interface ClaimUpiResponse {
  already_pending: boolean;
  amount_paise: number;
}

export type PublicErrorCode =
  | "INVALID_TABLE"
  | "ORDERING_PAUSED"
  | "ITEM_UNAVAILABLE"
  | "EMPTY_ORDER"
  | "TOO_MANY_LINES"
  | "INVALID_QUANTITY"
  | "NO_OPEN_SESSION"
  | "ONLINE_PAYMENT_DISABLED"
  | "NOTHING_DUE"
  | "TOO_MANY_CLAIMS"
  | "RATE_LIMITED"
  | "INVALID_REQUEST"
  | "PAYLOAD_TOO_LARGE"
  | "SERVER_ERROR";

export interface PublicErrorResponse {
  error: PublicErrorCode;
  item_ids?: string[];
  retry_after_seconds?: number;
}
