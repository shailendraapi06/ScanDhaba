import type { PaymentState } from "@/lib/status";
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

export interface PublicErrorResponse {
  error: "INVALID_TABLE" | "SERVER_ERROR";
}
