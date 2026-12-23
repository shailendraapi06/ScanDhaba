import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { publicMenuQuerySchema } from "@/lib/validation/public";

export interface ResolvedTableContext {
  restaurant: {
    id: string;
    name: string;
    slug: string;
    logo_url: string | null;
  };
  table: {
    id: string;
    label: string;
  };
  slug: string;
  token: string;
}

/**
 * Validates slug + qr_token and resolves the active restaurant and active table
 * belonging to it. Returns null for any invalid input, missing row, or mismatch
 * (so callers return a generic 404 INVALID_TABLE without leaking which part failed).
 *
 * Never logs the token.
 */
export async function resolvePublicTable(
  supabase: SupabaseClient,
  rawSlug: string | null | undefined,
  rawToken: string | null | undefined
): Promise<ResolvedTableContext | null> {
  const parsed = publicMenuQuerySchema.safeParse({
    slug: (rawSlug ?? "").trim(),
    t: (rawToken ?? "").trim(),
  });

  if (!parsed.success) {
    return null;
  }

  const { slug, t } = parsed.data;

  const { data: restaurant, error: restaurantErr } = await supabase
    .from("restaurants")
    .select("id, name, slug, logo_url")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (restaurantErr) {
    throw restaurantErr;
  }

  if (!restaurant) {
    return null;
  }

  const { data: table, error: tableErr } = await supabase
    .from("restaurant_tables")
    .select("id, label")
    .eq("restaurant_id", restaurant.id)
    .eq("qr_token", t)
    .eq("is_active", true)
    .maybeSingle();

  if (tableErr) {
    throw tableErr;
  }

  if (!table) {
    return null;
  }

  return {
    restaurant: {
      id: restaurant.id as string,
      name: restaurant.name as string,
      slug: restaurant.slug as string,
      logo_url: (restaurant.logo_url as string | null) ?? null,
    },
    table: {
      id: table.id as string,
      label: table.label as string,
    },
    slug,
    token: t,
  };
}
