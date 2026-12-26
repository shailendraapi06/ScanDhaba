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
