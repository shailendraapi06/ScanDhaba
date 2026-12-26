"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminContext } from "@/lib/admin/getAdminContext";
import { revalidatePublicSite } from "@/lib/public/revalidatePublicSite";
import {
  extractMenuImageStoragePath,
  MENU_IMAGES_BUCKET,
} from "@/lib/image";
import {
  GALLERY_MAX_PHOTOS,
  galleryImageIdSchema,
  galleryImageUrlSchema,
  restaurantPageSchema,
  type RestaurantPageFormInput,
} from "@/lib/validation/restaurantPage";
import type {
  RestaurantGalleryRow,
  RestaurantProfileRow,
} from "@/types/database";

type ActionError = {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string>;
};

export type SaveRestaurantPageResult =
  | {
      ok: true;
      profile: RestaurantProfileRow;
      phone: string | null;
      address: string | null;
    }
  | ActionError;

export type GalleryListResult =
  | { ok: true; gallery: RestaurantGalleryRow[] }
  | ActionError;

export type AddGalleryImageResult =
  | { ok: true; image: RestaurantGalleryRow }
  | ActionError;

export type DeleteGalleryImageResult =
  | { ok: true; id: string }
  | ActionError;

function extractFieldErrors(
  issues: { path: PropertyKey[]; message: string }[]
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

function safeRevalidatePaths() {
  revalidatePublicSite();
  for (const path of ["/admin/settings", "/admin/settings/restaurant-page"]) {
    try {
      revalidatePath(path);
    } catch {
      // Never fail a save if revalidation throws outside request context.
    }
  }
}

function isAllowedGalleryUrl(url: string, restaurantId: string): boolean {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return false;
  const path = extractMenuImageStoragePath(url, supabaseUrl);
  return path !== null && path.startsWith(`${restaurantId}/gallery/`);
}

async function cleanupGalleryFile(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  restaurantId: string,
  url: string
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return;
  const path = extractMenuImageStoragePath(url, supabaseUrl);
  if (!path || !path.startsWith(`${restaurantId}/gallery/`)) return;

  const { error } = await supabase.storage
    .from(MENU_IMAGES_BUCKET)
    .remove([path]);
  if (error) {
    console.warn("Gallery storage cleanup skipped:", error.message);
  }
}

async function getAuthedContext(): Promise<
  | {
      ok: true;
      restaurantId: string;
      supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
    }
  | ActionError
> {
  const context = await getAdminContext();
  if (!context.restaurant) {
    return { ok: false, error: "No restaurant is linked to this account." };
  }
  const supabase = await createSupabaseServerClient();
  return { ok: true, restaurantId: context.restaurant.id, supabase };
}

function mapProfileDbError(error: { code?: string; message?: string }): string {
  if (error.code === "42501") {
    return "You do not have permission to update these details.";
  }
  if (error.code === "23514") {
    return "One of the fields has an invalid format. Please check your entries and try again.";
  }
  if (error.code === "22P02") {
    return "Invalid input value. Please check times and links and try again.";
  }
  return "Could not save restaurant page settings. Please try again.";
}

/**
 * Updates restaurant_profile and restaurants.{phone, address} for the logged-in
 * admin's restaurant (never trusts a restaurant_id from the browser).
 * Uses only the session-bound server client (RLS enforced).
 */
export async function saveRestaurantPage(
  rawInput: RestaurantPageFormInput
): Promise<SaveRestaurantPageResult> {
  const parsed = restaurantPageSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Please fix the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const auth = await getAuthedContext();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;
  const values = parsed.data;

  // Snapshot existing phone & address so we can attempt rollback if profile update fails.
  const { data: currentRestaurant } = await supabase
    .from("restaurants")
    .select("phone, address")
    .eq("id", restaurantId)
    .maybeSingle();

  const { error: restaurantErr } = await supabase
    .from("restaurants")
    .update({
      phone: values.phone,
      address: values.address,
    })
    .eq("id", restaurantId);

  if (restaurantErr) {
    console.error("Restaurant contact update failed:", restaurantErr.code ?? "UNKNOWN");
    return {
      ok: false,
      error: "Could not save phone and address. Please try again.",
    };
  }

  const { data: updatedProfile, error: profileErr } = await supabase
    .from("restaurant_profile")
    .update({
      tagline: values.tagline,
      about: values.about,
      features: values.features,
      map_url: values.map_url,
      whatsapp: values.whatsapp,
      instagram_url: values.instagram_url,
      facebook_url: values.facebook_url,
      timings: values.timings,
      gstin: values.gstin,
      fssai: values.fssai,
      bill_prefix: values.bill_prefix,
      bill_footer: values.bill_footer,
      tax_label: values.tax_label,
      show_gst_split: values.show_gst_split,
      public_menu_enabled: values.public_menu_enabled,
      public_menu_show_prices: values.public_menu_show_prices,
      public_menu_hide_unavailable: values.public_menu_hide_unavailable,
      landing_enabled: values.landing_enabled,
      business_day_start: values.business_day_start,
    })
    .eq("restaurant_id", restaurantId)
    .select(
      "restaurant_id, tagline, about, features, map_url, whatsapp, instagram_url, facebook_url, timings, gstin, fssai, bill_prefix, bill_footer, tax_label, show_gst_split, public_menu_enabled, public_menu_show_prices, public_menu_hide_unavailable, landing_enabled, business_day_start, created_at, updated_at"
    )
    .single();

  if (profileErr || !updatedProfile) {
    console.error("Restaurant profile update failed:", profileErr?.code ?? "UNKNOWN");
    // Best-effort compensation to avoid leaving phone/address updated without profile.
    if (currentRestaurant) {
      await supabase
        .from("restaurants")
        .update({
          phone: (currentRestaurant.phone as string | null) ?? null,
          address: (currentRestaurant.address as string | null) ?? null,
        })
        .eq("id", restaurantId);
    }
    return {
      ok: false,
      error: profileErr
        ? mapProfileDbError(profileErr)
        : "Could not save restaurant page settings. Please try again.",
    };
  }

  safeRevalidatePaths();

  return {
    ok: true,
    profile: updatedProfile as RestaurantProfileRow,
    phone: values.phone,
    address: values.address,
  };
}

/**
 * Registers an uploaded gallery image URL after verifying it belongs to this
 * project's menu-images bucket under {restaurant_id}/gallery/.
 */
export async function addGalleryImage(input: {
  image_url: string;
}): Promise<AddGalleryImageResult> {
  const parsed = galleryImageUrlSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid image URL." };
  }

  const auth = await getAuthedContext();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;
  const imageUrl = parsed.data.image_url;

  if (!isAllowedGalleryUrl(imageUrl, restaurantId)) {
    return {
      ok: false,
      error: "Photo must be uploaded through ScanDhaba for your restaurant.",
    };
  }

  const { data: existingRows, error: listErr } = await supabase
    .from("restaurant_gallery")
    .select("sort_order")
    .eq("restaurant_id", restaurantId)
    .order("sort_order", { ascending: false })
    .limit(1);

  if (listErr) {
    return { ok: false, error: "Could not load gallery. Please try again." };
  }

  const maxSort =
    existingRows && existingRows.length > 0
      ? Number(existingRows[0].sort_order)
      : -1;
  const nextSortOrder = maxSort + 1;

  const { data: inserted, error: insertErr } = await supabase
    .from("restaurant_gallery")
    .insert({
      restaurant_id: restaurantId,
      image_url: imageUrl,
      sort_order: nextSortOrder,
    })
    .select("id, restaurant_id, image_url, sort_order, created_at")
    .single();

  if (insertErr || !inserted) {
    if ((insertErr?.message ?? "").includes("GALLERY_FULL")) {
      return {
        ok: false,
        error: `Maximum ${GALLERY_MAX_PHOTOS} photos`,
      };
    }
    console.error("Gallery insert failed:", insertErr?.code ?? "UNKNOWN");
    return {
      ok: false,
      error: "Could not save photo to gallery. Please try again.",
    };
  }

  safeRevalidatePaths();
  return { ok: true, image: inserted as RestaurantGalleryRow };
}

async function swapGalleryPosition(
  id: string,
  direction: "up" | "down"
): Promise<GalleryListResult> {
  const parsed = galleryImageIdSchema.safeParse({ id });
  if (!parsed.success) {
    return { ok: false, error: "Invalid photo selected." };
  }

  const auth = await getAuthedContext();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;

  const { data: rows, error: loadErr } = await supabase
    .from("restaurant_gallery")
    .select("id, restaurant_id, image_url, sort_order, created_at")
    .eq("restaurant_id", restaurantId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (loadErr || !rows) {
    return { ok: false, error: "Could not load gallery photos." };
  }

  const list = [...(rows as RestaurantGalleryRow[])];
  const index = list.findIndex((item) => item.id === parsed.data.id);
  if (index === -1) {
    return { ok: false, error: "Photo not found. Please refresh the page." };
  }

  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= list.length) {
    return { ok: true, gallery: list };
  }

  const temp = list[index];
  list[index] = list[targetIndex];
  list[targetIndex] = temp;

  const updatedList: RestaurantGalleryRow[] = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (item.sort_order === i) {
      updatedList.push(item);
      continue;
    }

    const { data: updated, error: updateErr } = await supabase
      .from("restaurant_gallery")
      .update({ sort_order: i })
      .eq("id", item.id)
      .eq("restaurant_id", restaurantId)
      .select("id, restaurant_id, image_url, sort_order, created_at")
      .single();

    if (updateErr || !updated) {
      console.error("Gallery reorder failed:", updateErr?.code ?? "UNKNOWN");
      return {
        ok: false,
        error: "Could not reorder gallery photos. Please try again.",
      };
    }

    updatedList.push(updated as RestaurantGalleryRow);
  }

  safeRevalidatePaths();
  return { ok: true, gallery: updatedList };
}

export async function moveGalleryImageUp(
  id: string
): Promise<GalleryListResult> {
  return swapGalleryPosition(id, "up");
}

export async function moveGalleryImageDown(
  id: string
): Promise<GalleryListResult> {
  return swapGalleryPosition(id, "down");
}

/**
 * Deletes a gallery photo row (RLS scoped) and attempts best-effort storage cleanup.
 */
export async function deleteGalleryImage(
  id: string
): Promise<DeleteGalleryImageResult> {
  const parsed = galleryImageIdSchema.safeParse({ id });
  if (!parsed.success) {
    return { ok: false, error: "Invalid photo selected." };
  }

  const auth = await getAuthedContext();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;

  const { data: existing, error: fetchErr } = await supabase
    .from("restaurant_gallery")
    .select("id, image_url")
    .eq("id", parsed.data.id)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { ok: false, error: "Photo not found. Please refresh the page." };
  }

  const { error: deleteErr } = await supabase
    .from("restaurant_gallery")
    .delete()
    .eq("id", parsed.data.id)
    .eq("restaurant_id", restaurantId);

  if (deleteErr) {
    console.error("Gallery delete failed:", deleteErr.code ?? "UNKNOWN");
    return {
      ok: false,
      error: "Could not delete this photo. Please try again.",
    };
  }

  await cleanupGalleryFile(
    supabase,
    restaurantId,
    existing.image_url as string
  );

  safeRevalidatePaths();
  return { ok: true, id: parsed.data.id };
}
