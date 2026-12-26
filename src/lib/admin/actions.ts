"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  settingsSchema,
  type SettingsFormValues,
} from "@/lib/admin/validation";
import { extractLogoStoragePath } from "@/lib/admin/storage";
import { revalidatePublicSite } from "@/lib/public/revalidatePublicSite";

export type UpdateSettingsResult =
  | {
      ok: true;
      data: {
        name: string;
        logo_url: string | null;
        accept_orders: boolean;
      };
    }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string>;
    };

/**
 * Signs out the current admin user and redirects to /admin/login.
 */
export async function logoutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

function isAllowedLogoUrl(url: string | null, restaurantId: string): boolean {
  if (!url) return true;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return false;

  const storagePath = extractLogoStoragePath(url, supabaseUrl);
  return storagePath !== null && storagePath.startsWith(`${restaurantId}/`);
}

/**
 * Updates restaurants and restaurant_settings for the logged-in admin's restaurant.
 * Never trusts a restaurant_id from the client; derives it from restaurant_members.
 * Uses only the session-bound server Supabase client (protected by RLS).
 */
export async function updateSettingsAction(
  rawInput: SettingsFormValues
): Promise<UpdateSettingsResult> {
  const parsed = settingsSchema.safeParse(rawInput);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please check the highlighted fields.",
      fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      ok: false,
      error: "Your session has expired. Please log in again.",
    };
  }

  // Derive restaurant_id on the server from the logged-in user's membership.
  // TODO: Support multi-restaurant selection if a user belongs to multiple restaurants.
  const { data: memberships, error: memberError } = await supabase
    .from("restaurant_members")
    .select("restaurant_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1);

  if (memberError || !memberships || memberships.length === 0) {
    return {
      ok: false,
      error: "No restaurant is linked to this account.",
    };
  }

  const restaurantId = memberships[0].restaurant_id as string;
  const values = parsed.data;

  if (!isAllowedLogoUrl(values.logo_url, restaurantId)) {
    return {
      ok: false,
      error: "Logo image must be uploaded through ScanDhaba for your restaurant.",
      fieldErrors: { logo_url: "Please upload a valid logo image." },
    };
  }

  // Read current logo_url so we can remove the old file safely after updating.
  const { data: currentRestaurant } = await supabase
    .from("restaurants")
    .select("logo_url")
    .eq("id", restaurantId)
    .maybeSingle();

  const oldLogoUrl = (currentRestaurant?.logo_url as string | null) ?? null;

  const { error: restaurantUpdateError } = await supabase
    .from("restaurants")
    .update({
      name: values.name,
      logo_url: values.logo_url,
      phone: values.phone,
      address: values.address,
    })
    .eq("id", restaurantId);

  if (restaurantUpdateError) {
    console.error("Restaurant update failed:", restaurantUpdateError.message);
    return {
      ok: false,
      error: "Could not save restaurant profile. Please try again.",
    };
  }

  const { error: settingsUpdateError } = await supabase
    .from("restaurant_settings")
    .update({
      upi_id: values.upi_id,
      online_payment_enabled: values.online_payment_enabled,
      counter_payment_enabled: values.counter_payment_enabled,
      tax_enabled: values.tax_enabled,
      tax_percent: values.tax_percent,
      prices_include_tax: values.prices_include_tax,
      service_charge_percent: values.service_charge_percent,
      accept_orders: values.accept_orders,
      require_approval: values.require_approval,
      sound_alerts: values.sound_alerts,
    })
    .eq("restaurant_id", restaurantId);

  if (settingsUpdateError) {
    console.error("Settings update failed:", settingsUpdateError.message);
    return {
      ok: false,
      error: "Profile saved, but settings could not be updated. Please try again.",
    };
  }

  // Best-effort cleanup of the previous logo file when replaced or removed.
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (oldLogoUrl && oldLogoUrl !== values.logo_url && supabaseUrl) {
    const oldPath = extractLogoStoragePath(oldLogoUrl, supabaseUrl);
    if (oldPath && oldPath.startsWith(`${restaurantId}/logo-`)) {
      const { error: removeError } = await supabase.storage
        .from("menu-images")
        .remove([oldPath]);
      if (removeError) {
        // Non-fatal: the new setting is already saved cleanly.
        console.warn("Old logo cleanup skipped:", removeError.message);
      }
    }
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/admin/settings");
  revalidatePublicSite();

  return {
    ok: true,
    data: {
      name: values.name,
      logo_url: values.logo_url,
      accept_orders: values.accept_orders,
    },
  };
}
