import "server-only";

import { getDefaultRestaurantSlug } from "@/lib/env";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import type { RestaurantTimings } from "@/types/database";
import type {
  PublicGallery,
  PublicMenuCategory,
  PublicMenuData,
  PublicMenuItem,
  PublicPopularItem,
  PublicProfile,
  PublicRestaurantInfo,
  PublicSiteData,
} from "@/types/site";

export interface DefaultRestaurant {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  phone: string | null;
  address: string | null;
}

const DEFAULT_PUBLIC_PROFILE: PublicProfile = {
  tagline: null,
  about: null,
  features: [],
  map_url: null,
  whatsapp: null,
  instagram_url: null,
  facebook_url: null,
  timings: {},
  fssai: null,
  public_menu_enabled: true,
  public_menu_show_prices: true,
  public_menu_hide_unavailable: false,
  landing_enabled: true,
};

const POPULAR_ITEMS_LIMIT = 8;

function toPublicRestaurantInfo(restaurant: DefaultRestaurant): PublicRestaurantInfo {
  return {
    name: restaurant.name,
    logo_url: restaurant.logo_url,
    phone: restaurant.phone,
    address: restaurant.address,
  };
}

function normalizeTimings(raw: unknown): RestaurantTimings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  return raw as RestaurantTimings;
}

function mapPublicProfile(
  row: {
    tagline: string | null;
    about: string | null;
    features: string[] | null;
    map_url: string | null;
    whatsapp: string | null;
    instagram_url: string | null;
    facebook_url: string | null;
    timings: unknown;
    fssai: string | null;
    public_menu_enabled: boolean | null;
    public_menu_show_prices: boolean | null;
    public_menu_hide_unavailable: boolean | null;
    landing_enabled: boolean | null;
  } | null
): PublicProfile {
  if (!row) {
    return { ...DEFAULT_PUBLIC_PROFILE, features: [], timings: {} };
  }

  return {
    tagline: row.tagline ?? null,
    about: row.about ?? null,
    features: Array.isArray(row.features) ? row.features : [],
    map_url: row.map_url ?? null,
    whatsapp: row.whatsapp ?? null,
    instagram_url: row.instagram_url ?? null,
    facebook_url: row.facebook_url ?? null,
    timings: normalizeTimings(row.timings),
    fssai: row.fssai ?? null,
    public_menu_enabled: row.public_menu_enabled ?? true,
    public_menu_show_prices: row.public_menu_show_prices ?? true,
    public_menu_hide_unavailable: row.public_menu_hide_unavailable ?? false,
    landing_enabled: row.landing_enabled ?? true,
  };
}

/**
 * Resolves the active default restaurant configured by DEFAULT_RESTAURANT_SLUG.
 * Returns null (and logs one short warning without secrets) when missing or inactive.
 */
export async function getDefaultRestaurant(): Promise<DefaultRestaurant | null> {
  const slug = getDefaultRestaurantSlug();
  if (!slug) {
    console.warn("Public site: DEFAULT_RESTAURANT_SLUG is not set.");
    return null;
  }

  let supabase;
  try {
    supabase = createSupabaseServiceClient();
  } catch {
    console.warn("Public site: Supabase service environment is not configured.");
    return null;
  }

  const { data, error } = await supabase
    .from("restaurants")
    .select("id, name, slug, logo_url, phone, address")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    console.warn("Public site: failed to load default restaurant.");
    return null;
  }

  if (!data) {
    console.warn("Public site: no active restaurant found for configured slug.");
    return null;
  }

  return {
    id: data.id as string,
    name: data.name as string,
    slug: data.slug as string,
    logo_url: (data.logo_url as string | null) ?? null,
    phone: (data.phone as string | null) ?? null,
    address: (data.address as string | null) ?? null,
  };
}

async function fetchProfileAndGallery(restaurantId: string): Promise<{
  profile: PublicProfile;
  gallery: PublicGallery[];
}> {
  const supabase = createSupabaseServiceClient();

  const [profileRes, galleryRes] = await Promise.all([
    supabase
      .from("restaurant_profile")
      .select(
        "tagline, about, features, map_url, whatsapp, instagram_url, facebook_url, timings, fssai, public_menu_enabled, public_menu_show_prices, public_menu_hide_unavailable, landing_enabled"
      )
      .eq("restaurant_id", restaurantId)
      .maybeSingle(),
    supabase
      .from("restaurant_gallery")
      .select("image_url, sort_order")
      .eq("restaurant_id", restaurantId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (profileRes.error) {
    console.warn("Public site: failed to load restaurant_profile; using defaults.");
  }
  if (galleryRes.error) {
    console.warn("Public site: failed to load restaurant_gallery.");
  }

  const profile = mapPublicProfile(profileRes.data ?? null);
  const gallery: PublicGallery[] = (galleryRes.data ?? []).map((row) => ({
    image_url: row.image_url as string,
    sort_order: Number(row.sort_order),
  }));

  return { profile, gallery };
}

/**
 * Loads allow-listed data for the public landing page (/).
 * Returns null if no default restaurant is configured or active.
 */
export async function getPublicSiteData(): Promise<PublicSiteData | null> {
  const restaurant = await getDefaultRestaurant();
  if (!restaurant) return null;

  const { profile, gallery } = await fetchProfileAndGallery(restaurant.id);

  let popularItems: PublicPopularItem[] = [];

  // Rule: when public_menu_enabled is false, popularItems must be empty (menu is private).
  if (profile.public_menu_enabled) {
    const supabase = createSupabaseServiceClient();
    const [categoriesRes, itemsRes] = await Promise.all([
      supabase
        .from("menu_categories")
        .select("id, sort_order, name")
        .eq("restaurant_id", restaurant.id)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("menu_items")
        .select(
          "category_id, name, description, image_url, is_veg, price_paise, sort_order"
        )
        .eq("restaurant_id", restaurant.id)
        .eq("is_popular", true)
        .eq("is_available", true)
        .eq("is_archived", false)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
    ]);

    if (categoriesRes.error || itemsRes.error) {
      console.warn("Public site: failed to load popular menu items.");
    } else {
      const categoryOrder = new Map<string, number>();
      (categoriesRes.data ?? []).forEach((cat, idx) => {
        categoryOrder.set(cat.id as string, idx);
      });

      const sorted = [...(itemsRes.data ?? [])].sort((a, b) => {
        const catA = categoryOrder.get(a.category_id as string) ?? Number.MAX_SAFE_INTEGER;
        const catB = categoryOrder.get(b.category_id as string) ?? Number.MAX_SAFE_INTEGER;
        if (catA !== catB) return catA - catB;
        const sortDiff = Number(a.sort_order) - Number(b.sort_order);
        if (sortDiff !== 0) return sortDiff;
        return String(a.name).localeCompare(String(b.name));
      });

      popularItems = sorted.slice(0, POPULAR_ITEMS_LIMIT).map((row) => {
        const item: PublicPopularItem = {
          name: row.name as string,
          description: (row.description as string | null) ?? null,
          image_url: (row.image_url as string | null) ?? null,
          is_veg: Boolean(row.is_veg),
        };
        // Rule: omit price_paise completely on the server when show prices is off.
        if (profile.public_menu_show_prices) {
          item.price_paise = Number(row.price_paise);
        }
        return item;
      });
    }
  }

  return {
    restaurant: toPublicRestaurantInfo(restaurant),
    profile,
    gallery,
    popularItems,
  };
}

/**
 * Loads allow-listed data for the public read-only menu (/menu).
 * Returns null if no default restaurant is configured or active.
 */
export async function getPublicMenuData(): Promise<PublicMenuData | null> {
  const restaurant = await getDefaultRestaurant();
  if (!restaurant) return null;

  const { profile, gallery } = await fetchProfileAndGallery(restaurant.id);

  if (!profile.public_menu_enabled) {
    return {
      restaurant: toPublicRestaurantInfo(restaurant),
      profile,
      gallery,
      categories: [],
    };
  }

  const supabase = createSupabaseServiceClient();
  const [categoriesRes, itemsRes] = await Promise.all([
    supabase
      .from("menu_categories")
      .select("id, name, sort_order")
      .eq("restaurant_id", restaurant.id)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("menu_items")
      .select(
        "category_id, name, description, image_url, is_veg, is_popular, is_available, price_paise, sort_order"
      )
      .eq("restaurant_id", restaurant.id)
      .eq("is_archived", false)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  if (categoriesRes.error || itemsRes.error) {
    console.warn("Public site: failed to load public menu items.");
    return {
      restaurant: toPublicRestaurantInfo(restaurant),
      profile,
      gallery,
      categories: [],
    };
  }

  const itemsByCategory = new Map<string, PublicMenuItem[]>();
  for (const row of itemsRes.data ?? []) {
    const isAvailable = Boolean(row.is_available);
    if (profile.public_menu_hide_unavailable && !isAvailable) {
      continue;
    }

    const item: PublicMenuItem = {
      name: row.name as string,
      description: (row.description as string | null) ?? null,
      image_url: (row.image_url as string | null) ?? null,
      is_veg: Boolean(row.is_veg),
      is_popular: Boolean(row.is_popular),
      is_available: isAvailable,
    };

    // Rule: omit price_paise completely on the server when show prices is off.
    if (profile.public_menu_show_prices) {
      item.price_paise = Number(row.price_paise);
    }

    const catId = row.category_id as string;
    const list = itemsByCategory.get(catId);
    if (list) {
      list.push(item);
    } else {
      itemsByCategory.set(catId, [item]);
    }
  }

  // Only include categories that have at least one visible item; drop all ids.
  const categories: PublicMenuCategory[] = [];
  for (const cat of categoriesRes.data ?? []) {
    const catItems = itemsByCategory.get(cat.id as string);
    if (!catItems || catItems.length === 0) continue;
    categories.push({
      name: cat.name as string,
      items: catItems,
    });
  }

  return {
    restaurant: toPublicRestaurantInfo(restaurant),
    profile,
    gallery,
    categories,
  };
}
