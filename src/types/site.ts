import type { RestaurantTimings } from "@/types/database";

export type PublicTimings = RestaurantTimings;

/**
 * Publicly safe restaurant profile fields (M13 landing page & public menu).
 * Intentionally excludes gstin and all bill configuration fields.
 */
export interface PublicProfile {
  tagline: string | null;
  about: string | null;
  features: string[];
  map_url: string | null;
  whatsapp: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  timings: PublicTimings;
  fssai: string | null;
  public_menu_enabled: boolean;
  public_menu_show_prices: boolean;
  public_menu_hide_unavailable: boolean;
  landing_enabled: boolean;
}

export interface PublicGallery {
  image_url: string;
  sort_order: number;
}

export interface PublicRestaurantInfo {
  name: string;
  logo_url: string | null;
  phone: string | null;
  address: string | null;
}

/**
 * Popular item allow-list for the landing page.
 * When public_menu_show_prices is false, price_paise is omitted completely on the server.
 */
export interface PublicPopularItem {
  name: string;
  description: string | null;
  image_url: string | null;
  is_veg: boolean;
  price_paise?: number;
}

/**
 * Public landing page payload (no ids, tokens, gstin, upi_id, or customer data).
 */
export interface PublicSiteData {
  restaurant: PublicRestaurantInfo;
  profile: PublicProfile;
  gallery: PublicGallery[];
  popularItems: PublicPopularItem[];
}

/**
 * Public menu item allow-list.
 * When public_menu_show_prices is false, price_paise is omitted completely on the server.
 */
export interface PublicMenuItem {
  name: string;
  description: string | null;
  image_url: string | null;
  is_veg: boolean;
  is_popular: boolean;
  is_available: boolean;
  price_paise?: number;
}

export interface PublicMenuCategory {
  name: string;
  items: PublicMenuItem[];
}

/**
 * Public read-only menu payload (no ids, tokens, gstin, upi_id, or customer data).
 */
export interface PublicMenuData {
  restaurant: PublicRestaurantInfo;
  profile: PublicProfile;
  gallery: PublicGallery[];
  categories: PublicMenuCategory[];
}
