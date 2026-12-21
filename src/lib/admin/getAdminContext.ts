import "server-only";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MemberRole, RestaurantRow } from "@/types/database";

export type AdminRestaurant = Pick<
  RestaurantRow,
  "id" | "name" | "slug" | "logo_url"
>;

export interface AdminContext {
  user: {
    id: string;
    email: string | null;
  };
  restaurant: AdminRestaurant | null;
  role: MemberRole | null;
}

/**
 * Loads the logged-in admin user and their linked restaurant through restaurant_members.
 * Always verifies the user via supabase.auth.getUser() (never getSession()).
 * Uses only the session-bound server Supabase client (protected by RLS).
 */
export async function getAdminContext(): Promise<AdminContext> {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/admin/login");
  }

  // TODO: If a user belongs to more than one restaurant, add a restaurant switcher.
  // For MVP, pick the earliest membership row.
  const { data: memberships, error: membershipError } = await supabase
    .from("restaurant_members")
    .select("restaurant_id, role")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1);

  if (membershipError) {
    console.error("Failed to load restaurant membership:", membershipError.message);
    return {
      user: { id: user.id, email: user.email ?? null },
      restaurant: null,
      role: null,
    };
  }

  const membership = memberships?.[0];
  if (!membership) {
    return {
      user: { id: user.id, email: user.email ?? null },
      restaurant: null,
      role: null,
    };
  }

  const { data: restaurant, error: restaurantError } = await supabase
    .from("restaurants")
    .select("id, name, slug, logo_url")
    .eq("id", membership.restaurant_id)
    .maybeSingle();

  if (restaurantError || !restaurant) {
    if (restaurantError) {
      console.error("Failed to load restaurant:", restaurantError.message);
    }
    return {
      user: { id: user.id, email: user.email ?? null },
      restaurant: null,
      role: null,
    };
  }

  return {
    user: { id: user.id, email: user.email ?? null },
    restaurant: restaurant as AdminRestaurant,
    role: membership.role as MemberRole,
  };
}
