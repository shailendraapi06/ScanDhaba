import type {
  OrderStatus,
  PaymentMethod,
  PaymentState,
  PaymentStatus,
  SessionStatus,
} from "@/lib/status";

export type MemberRole = "owner" | "staff";

export interface RestaurantRow {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  phone: string | null;
  address: string | null;
  is_active: boolean;
  created_at: string;
}

export interface RestaurantMemberRow {
  id: string;
  restaurant_id: string;
  user_id: string;
  role: MemberRole;
  created_at: string;
}

export interface RestaurantSettingsRow {
  restaurant_id: string;
  upi_id: string | null;
  online_payment_enabled: boolean;
  counter_payment_enabled: boolean;
  tax_enabled: boolean;
  tax_percent: number;
  prices_include_tax: boolean;
  service_charge_percent: number;
  accept_orders: boolean;
  require_approval: boolean;
  sound_alerts: boolean;
  created_at: string;
  updated_at: string;
}

export interface RestaurantTableRow {
  id: string;
  restaurant_id: string;
  label: string;
  qr_token: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface MenuCategoryRow {
  id: string;
  restaurant_id: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface MenuItemRow {
  id: string;
  restaurant_id: string;
  category_id: string;
  name: string;
  description: string | null;
  price_paise: number;
  image_url: string | null;
  is_veg: boolean;
  is_popular: boolean;
  is_available: boolean;
  is_archived: boolean;
  sort_order: number;
  created_at: string;
}

export interface TableSessionRow {
  id: string;
  restaurant_id: string;
  table_id: string;
  status: SessionStatus;
  bill_no: number;
  bill_prefix: string;
  opened_at: string;
  closed_at: string | null;
  closed_reason: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  created_at: string;
}

export interface OrderRow {
  id: string;
  restaurant_id: string;
  session_id: string;
  order_no: number;
  status: OrderStatus;
  note: string | null;
  subtotal_paise: number;
  tax_paise: number;
  service_paise: number;
  total_paise: number;
  created_at: string;
  updated_at: string;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  menu_item_id: string;
  name_snapshot: string;
  unit_price_paise: number;
  quantity: number;
  note: string | null;
  created_at: string;
}

export interface PaymentRow {
  id: string;
  restaurant_id: string;
  session_id: string;
  amount_paise: number;
  method: PaymentMethod;
  status: PaymentStatus;
  gateway_ref: string | null;
  created_by: string | null;
  confirmed_at: string | null;
  created_at: string;
}

export interface SessionSummaryRow {
  session_id: string;
  restaurant_id: string;
  table_id: string;
  status: SessionStatus;
  bill_paise: number;
  paid_paise: number;
  balance_paise: number;
  payment_status: PaymentState;
  has_pending_payment: boolean;
}

export interface PlaceOrderResult {
  session_id: string;
  order_id: string;
  order_no: number;
  status: OrderStatus;
  subtotal_paise: number;
  tax_paise: number;
  service_paise: number;
  total_paise: number;
}

export type PlaceOrderErrorCode =
  | "INVALID_TABLE"
  | "ORDERING_PAUSED"
  | "EMPTY_ORDER"
  | "TOO_MANY_LINES"
  | "INVALID_QUANTITY"
  | "ITEM_UNAVAILABLE";

export type AdminOrderErrorCode =
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "STALE"
  | "INVALID_STATUS"
  | "INVALID_TRANSITION"
  | "INVALID_METHOD"
  | "INVALID_AMOUNT"
  | "INVALID_ACTION"
  | "SESSION_CLOSED"
  | "AMOUNT_EXCEEDS_BALANCE"
  | "NOTHING_DUE"
  | "ORDERS_NOT_SERVED"
  | "PENDING_PAYMENT"
  | "NOT_PAID"
  | "ALREADY_RESOLVED"
  | "ALREADY_CLOSED"
  | "INVALID_REQUEST"
  | "UNKNOWN";

export interface AdminSetOrderStatusResult {
  order_id: string;
  status: OrderStatus;
  updated_at: string;
}

export interface AdminRecordPaymentResult {
  payment_id: string;
  bill_paise: number;
  paid_paise: number;
  balance_paise: number;
  payment_status: PaymentState;
}

export interface AdminResolvePaymentResult {
  payment_id: string;
  status: PaymentStatus;
  bill_paise: number;
  paid_paise: number;
  balance_paise: number;
  payment_status: PaymentState;
}

export interface AdminCloseSessionResult {
  session_id: string;
  status: SessionStatus;
  closed_reason: string;
  closed_at: string;
}

export interface ClaimUpiPaymentResult {
  already_pending: boolean;
  amount_paise: number;
}

export type ClaimUpiPaymentErrorCode =
  | "INVALID_TABLE"
  | "NO_OPEN_SESSION"
  | "ONLINE_PAYMENT_DISABLED"
  | "NOTHING_DUE"
  | "TOO_MANY_CLAIMS";

export interface CheckRateLimitResult {
  allowed: boolean;
  remaining: number;
  retry_after_seconds: number;
}

export type WeekdayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type DayTiming =
  | { closed: true }
  | { open: string; close: string };

export type RestaurantTimings = Partial<Record<WeekdayKey, DayTiming>>;

export type TaxLabel = "Tax" | "GST";

export interface RestaurantProfileRow {
  restaurant_id: string;
  tagline: string | null;
  about: string | null;
  features: string[];
  map_url: string | null;
  whatsapp: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  timings: RestaurantTimings;
  gstin: string | null;
  fssai: string | null;
  bill_prefix: string;
  bill_footer: string | null;
  tax_label: TaxLabel;
  show_gst_split: boolean;
  public_menu_enabled: boolean;
  public_menu_show_prices: boolean;
  public_menu_hide_unavailable: boolean;
  landing_enabled: boolean;
  business_day_start: string;
  created_at: string;
  updated_at: string;
}

export type AdminRestaurantProfile = RestaurantProfileRow;

export interface RestaurantGalleryRow {
  id: string;
  restaurant_id: string;
  image_url: string;
  sort_order: number;
  created_at: string;
}
