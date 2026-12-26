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
  createCategorySchema,
  deleteCategorySchema,
  deleteItemSchema,
  menuItemSchema,
  renameCategorySchema,
  reorderCategoriesSchema,
  updateItemPriceSchema,
  updateItemStockSchema,
  type MenuItemFormInput,
} from "@/lib/validation/menu";
import type { MenuCategoryRow, MenuItemRow } from "@/types/database";

type ActionError = {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string>;
};

export type SaveMenuItemResult =
  | { ok: true; item: MenuItemRow; mode: "created" | "updated" }
  | ActionError;

export type UpdateStockResult =
  | { ok: true; id: string; is_available: boolean }
  | ActionError;

export type UpdatePriceResult =
  | { ok: true; id: string; price_paise: number }
  | ActionError;

export type DeleteMenuItemResult =
  | { ok: true; id: string; archived: boolean; message: string }
  | ActionError;

export type SaveCategoryResult =
  | { ok: true; category: MenuCategoryRow }
  | ActionError;

export type ReorderCategoriesResult =
  | { ok: true; categories: MenuCategoryRow[] }
  | ActionError;

export type DeleteCategoryResult =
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

function isAllowedItemImageUrl(
  url: string | null,
  restaurantId: string
): boolean {
  if (!url) return true;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return false;
  const path = extractMenuImageStoragePath(url, supabaseUrl);
  return path !== null && path.startsWith(`${restaurantId}/items/`);
}

async function cleanupOldItemImage(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  restaurantId: string,
  oldUrl: string | null
) {
  if (!oldUrl) return;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return;

  const oldPath = extractMenuImageStoragePath(oldUrl, supabaseUrl);
  if (!oldPath || !oldPath.startsWith(`${restaurantId}/items/`)) return;

  const { error } = await supabase.storage
    .from(MENU_IMAGES_BUCKET)
    .remove([oldPath]);
  if (error) {
    console.warn("Old menu item image cleanup skipped:", error.message);
  }
}

async function getAuthedRestaurantId(): Promise<
  | { ok: true; restaurantId: string; supabase: Awaited<ReturnType<typeof createSupabaseServerClient>> }
  | ActionError
> {
  const context = await getAdminContext();
  if (!context.restaurant) {
    return {
      ok: false,
      error: "No restaurant is linked to this account.",
    };
  }
  const supabase = await createSupabaseServerClient();
  return {
    ok: true,
    restaurantId: context.restaurant.id,
    supabase,
  };
}

function mapDbError(
  error: { code?: string; message?: string },
  fallback: string
): string {
  if (error.code === "42501") {
    return "You do not have permission to make this change.";
  }
  if (error.code === "22P02") {
    return "Invalid input value. Please check and try again.";
  }
  return fallback;
}

/**
 * Creates or updates a menu item for the logged-in admin's restaurant.
 */
export async function saveMenuItemAction(
  rawInput: MenuItemFormInput
): Promise<SaveMenuItemResult> {
  const parsed = menuItemSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Please check the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const auth = await getAuthedRestaurantId();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;
  const values = parsed.data;

  if (!isAllowedItemImageUrl(values.image_url, restaurantId)) {
    return {
      ok: false,
      error: "Dish photo must be uploaded for your restaurant.",
      fieldErrors: { image_url: "Please upload a valid dish photo." },
    };
  }

  // Ensure the selected category belongs to this restaurant.
  const { data: categoryRow, error: catError } = await supabase
    .from("menu_categories")
    .select("id")
    .eq("id", values.category_id)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (catError || !categoryRow) {
    return {
      ok: false,
      error: "Selected category does not exist. Please pick another category.",
      fieldErrors: { category_id: "Please pick a valid category." },
    };
  }

  if (values.id) {
    // Load current item to verify ownership and get old photo URL for cleanup.
    const { data: existingItem, error: existingError } = await supabase
      .from("menu_items")
      .select("id, image_url")
      .eq("id", values.id)
      .eq("restaurant_id", restaurantId)
      .eq("is_archived", false)
      .maybeSingle();

    if (existingError || !existingItem) {
      return {
        ok: false,
        error: "Could not find this dish. Please refresh the page.",
      };
    }

    const oldImageUrl = (existingItem.image_url as string | null) ?? null;

    const { data: updated, error: updateError } = await supabase
      .from("menu_items")
      .update({
        name: values.name,
        category_id: values.category_id,
        price_paise: values.price,
        description: values.description,
        image_url: values.image_url,
        is_veg: values.is_veg,
        is_popular: values.is_popular,
        is_available: values.is_available,
      })
      .eq("id", values.id)
      .eq("restaurant_id", restaurantId)
      .select(
        "id, restaurant_id, category_id, name, description, price_paise, image_url, is_veg, is_popular, is_available, is_archived, sort_order, created_at"
      )
      .single();

    if (updateError || !updated) {
      console.error("Menu item update failed:", updateError?.message);
      return {
        ok: false,
        error: updateError
          ? mapDbError(updateError, "Could not save dish. Please try again.")
          : "Could not save dish. Please try again.",
      };
    }

    if (oldImageUrl && oldImageUrl !== values.image_url) {
      await cleanupOldItemImage(supabase, restaurantId, oldImageUrl);
    }

    revalidatePath("/admin/menu");
    revalidatePublicSite();
    return { ok: true, item: updated as MenuItemRow, mode: "updated" };
  }

  // Creating a new item: sort_order = (max sort_order in that category) + 1.
  const { data: lastInCategory } = await supabase
    .from("menu_items")
    .select("sort_order")
    .eq("restaurant_id", restaurantId)
    .eq("category_id", values.category_id)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextSortOrder =
    typeof lastInCategory?.sort_order === "number"
      ? lastInCategory.sort_order + 1
      : 1;

  const { data: created, error: insertError } = await supabase
    .from("menu_items")
    .insert({
      restaurant_id: restaurantId,
      category_id: values.category_id,
      name: values.name,
      description: values.description,
      price_paise: values.price,
      image_url: values.image_url,
      is_veg: values.is_veg,
      is_popular: values.is_popular,
      is_available: values.is_available,
      is_archived: false,
      sort_order: nextSortOrder,
    })
    .select(
      "id, restaurant_id, category_id, name, description, price_paise, image_url, is_veg, is_popular, is_available, is_archived, sort_order, created_at"
    )
    .single();

  if (insertError || !created) {
    console.error("Menu item create failed:", insertError?.message);
    return {
      ok: false,
      error: insertError
        ? mapDbError(insertError, "Could not add dish. Please try again.")
        : "Could not add dish. Please try again.",
    };
  }

  revalidatePath("/admin/menu");
  revalidatePublicSite();
  return { ok: true, item: created as MenuItemRow, mode: "created" };
}

/**
 * Toggles an item's stock availability (is_available).
 */
export async function updateItemStockAction(input: {
  id: string;
  is_available: boolean;
}): Promise<UpdateStockResult> {
  const parsed = updateItemStockSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid stock update request." };
  }

  const auth = await getAuthedRestaurantId();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;

  const { data, error } = await supabase
    .from("menu_items")
    .update({ is_available: parsed.data.is_available })
    .eq("id", parsed.data.id)
    .eq("restaurant_id", restaurantId)
    .eq("is_archived", false)
    .select("id, is_available")
    .maybeSingle();

  if (error || !data) {
    console.error("Stock toggle failed:", error?.message);
    return {
      ok: false,
      error: error
        ? mapDbError(error, "Could not update stock status. Please try again.")
        : "Dish not found. Please refresh the page.",
    };
  }

  revalidatePath("/admin/menu");
  revalidatePublicSite();
  return { ok: true, id: data.id as string, is_available: Boolean(data.is_available) };
}

/**
 * Updates a menu item's price (integer paise). Past orders keep their snapshots.
 */
export async function updateItemPriceAction(input: {
  id: string;
  price: string | number;
}): Promise<UpdatePriceResult> {
  const parsed = updateItemPriceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please enter a valid price.",
    };
  }

  const auth = await getAuthedRestaurantId();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;

  const { data, error } = await supabase
    .from("menu_items")
    .update({ price_paise: parsed.data.price })
    .eq("id", parsed.data.id)
    .eq("restaurant_id", restaurantId)
    .eq("is_archived", false)
    .select("id, price_paise")
    .maybeSingle();

  if (error || !data) {
    console.error("Price update failed:", error?.message);
    return {
      ok: false,
      error: error
        ? mapDbError(error, "Could not update price. Please try again.")
        : "Dish not found. Please refresh the page.",
    };
  }

  revalidatePath("/admin/menu");
  revalidatePublicSite();
  return { ok: true, id: data.id as string, price_paise: Number(data.price_paise) };
}

/**
 * Deletes a menu item if it has no order history; otherwise archives it
 * (is_archived = true, is_available = false) so old bills stay accurate.
 * Also handles PostgreSQL FK error 23503 safely in case of a race condition.
 */
export async function deleteMenuItemAction(input: {
  id: string;
}): Promise<DeleteMenuItemResult> {
  const parsed = deleteItemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid dish selected." };
  }

  const auth = await getAuthedRestaurantId();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;
  const itemId = parsed.data.id;

  const { data: item, error: itemError } = await supabase
    .from("menu_items")
    .select("id, image_url")
    .eq("id", itemId)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (itemError || !item) {
    return {
      ok: false,
      error: "Dish not found. Please refresh the page.",
    };
  }

  const archiveItem = async (): Promise<DeleteMenuItemResult> => {
    const { error: archiveError } = await supabase
      .from("menu_items")
      .update({ is_archived: true, is_available: false })
      .eq("id", itemId)
      .eq("restaurant_id", restaurantId);

    if (archiveError) {
      console.error("Menu item archive failed:", archiveError.message);
      return {
        ok: false,
        error: mapDbError(
          archiveError,
          "Could not remove this dish. Please try again."
        ),
      };
    }

    revalidatePath("/admin/menu");
    revalidatePublicSite();
    return {
      ok: true,
      id: itemId,
      archived: true,
      message:
        "This item is used in past orders, so it was hidden instead of deleted. Your old bills stay correct.",
    };
  };

  // Check if the item appears in any order_items row (RLS scopes to this restaurant's orders).
  const { count, error: countError } = await supabase
    .from("order_items")
    .select("id", { count: "exact", head: true })
    .eq("menu_item_id", itemId);

  if (countError) {
    console.error("Order history check failed:", countError.message);
    return {
      ok: false,
      error: "Could not check past orders for this dish. Please try again.",
    };
  }

  if ((count ?? 0) > 0) {
    return archiveItem();
  }

  // No order history found: try deleting for real.
  const { error: deleteError } = await supabase
    .from("menu_items")
    .delete()
    .eq("id", itemId)
    .eq("restaurant_id", restaurantId);

  if (deleteError) {
    // Handle race condition where an order referenced this item just before DELETE.
    if (deleteError.code === "23503") {
      return archiveItem();
    }
    console.error("Menu item delete failed:", deleteError.message);
    return {
      ok: false,
      error: mapDbError(
        deleteError,
        "Could not delete this dish. Please try again."
      ),
    };
  }

  await cleanupOldItemImage(
    supabase,
    restaurantId,
    (item.image_url as string | null) ?? null
  );

  revalidatePath("/admin/menu");
  revalidatePublicSite();
  return {
    ok: true,
    id: itemId,
    archived: false,
    message: "Dish deleted.",
  };
}

/**
 * Adds a new menu category at the end (sort_order = max + 1).
 */
export async function createCategoryAction(input: {
  name: string;
}): Promise<SaveCategoryResult> {
  const parsed = createCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please enter a valid category name.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const auth = await getAuthedRestaurantId();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;

  const { data: lastCategory } = await supabase
    .from("menu_categories")
    .select("sort_order")
    .eq("restaurant_id", restaurantId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextSortOrder =
    typeof lastCategory?.sort_order === "number"
      ? lastCategory.sort_order + 1
      : 1;

  const { data: created, error } = await supabase
    .from("menu_categories")
    .insert({
      restaurant_id: restaurantId,
      name: parsed.data.name,
      sort_order: nextSortOrder,
    })
    .select("id, restaurant_id, name, sort_order, created_at")
    .single();

  if (error || !created) {
    if (error?.code === "23505") {
      return {
        ok: false,
        error: `A category named "${parsed.data.name}" already exists.`,
      };
    }
    console.error("Category create failed:", error?.message);
    return {
      ok: false,
      error: error
        ? mapDbError(error, "Could not add category. Please try again.")
        : "Could not add category. Please try again.",
    };
  }

  revalidatePath("/admin/menu");
  revalidatePublicSite();
  return { ok: true, category: created as MenuCategoryRow };
}

/**
 * Renames an existing menu category.
 */
export async function renameCategoryAction(input: {
  id: string;
  name: string;
}): Promise<SaveCategoryResult> {
  const parsed = renameCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please enter a valid category name.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const auth = await getAuthedRestaurantId();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;

  const { data: updated, error } = await supabase
    .from("menu_categories")
    .update({ name: parsed.data.name })
    .eq("id", parsed.data.id)
    .eq("restaurant_id", restaurantId)
    .select("id, restaurant_id, name, sort_order, created_at")
    .maybeSingle();

  if (error || !updated) {
    if (error?.code === "23505") {
      return {
        ok: false,
        error: `A category named "${parsed.data.name}" already exists.`,
      };
    }
    console.error("Category rename failed:", error?.message);
    return {
      ok: false,
      error: error
        ? mapDbError(error, "Could not rename category. Please try again.")
        : "Category not found. Please refresh the page.",
    };
  }

  revalidatePath("/admin/menu");
  revalidatePublicSite();
  return { ok: true, category: updated as MenuCategoryRow };
}

/**
 * Reorders categories safely by rewriting sort_order sequentially (1..N)
 * for all categories belonging to the logged-in admin's restaurant.
 */
export async function reorderCategoriesAction(input: {
  orderedIds: string[];
}): Promise<ReorderCategoriesResult> {
  const parsed = reorderCategoriesSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid category order." };
  }

  const auth = await getAuthedRestaurantId();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;

  const { data: existingRows, error: loadError } = await supabase
    .from("menu_categories")
    .select("id, restaurant_id, name, sort_order, created_at")
    .eq("restaurant_id", restaurantId)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (loadError || !existingRows) {
    return { ok: false, error: "Could not load categories. Please try again." };
  }

  const byId = new Map<string, MenuCategoryRow>();
  for (const row of existingRows as MenuCategoryRow[]) {
    byId.set(row.id, row);
  }

  const seen = new Set<string>();
  const finalOrder: MenuCategoryRow[] = [];

  for (const id of parsed.data.orderedIds) {
    const row = byId.get(id);
    if (row && !seen.has(id)) {
      seen.add(id);
      finalOrder.push(row);
    }
  }

  // Append any categories not present in orderedIds so none are lost.
  for (const row of existingRows as MenuCategoryRow[]) {
    if (!seen.has(row.id)) {
      finalOrder.push(row);
    }
  }

  const updatedRows: MenuCategoryRow[] = [];
  for (let index = 0; index < finalOrder.length; index++) {
    const row = finalOrder[index];
    const nextSortOrder = index + 1;
    if (row.sort_order === nextSortOrder) {
      updatedRows.push(row);
      continue;
    }

    const { data: updated, error: updateError } = await supabase
      .from("menu_categories")
      .update({ sort_order: nextSortOrder })
      .eq("id", row.id)
      .eq("restaurant_id", restaurantId)
      .select("id, restaurant_id, name, sort_order, created_at")
      .single();

    if (updateError || !updated) {
      console.error("Category reorder failed:", updateError?.message);
      return {
        ok: false,
        error: "Could not save the new category order. Please try again.",
      };
    }

    updatedRows.push(updated as MenuCategoryRow);
  }

  revalidatePath("/admin/menu");
  revalidatePublicSite();
  return { ok: true, categories: updatedRows };
}

/**
 * Deletes a category only if it has NO menu items at all (including archived ones).
 * Shows a clear message when active items or only archived items remain.
 */
export async function deleteCategoryAction(input: {
  id: string;
}): Promise<DeleteCategoryResult> {
  const parsed = deleteCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid category selected." };
  }

  const auth = await getAuthedRestaurantId();
  if (!auth.ok) return auth;

  const { restaurantId, supabase } = auth;
  const categoryId = parsed.data.id;

  const { data: categoryItems, error: itemsError } = await supabase
    .from("menu_items")
    .select("id, is_archived")
    .eq("restaurant_id", restaurantId)
    .eq("category_id", categoryId);

  if (itemsError) {
    console.error("Category item check failed:", itemsError.message);
    return {
      ok: false,
      error: "Could not check dishes in this category. Please try again.",
    };
  }

  const items = categoryItems ?? [];
  if (items.length > 0) {
    const activeCount = items.filter((item) => !item.is_archived).length;
    if (activeCount > 0) {
      return {
        ok: false,
        error: "Move or remove its items first.",
      };
    }
    return {
      ok: false,
      error:
        "This category still has past (hidden) dishes linked to old bills, so it cannot be deleted. You can rename it instead.",
    };
  }

  const { error: deleteError } = await supabase
    .from("menu_categories")
    .delete()
    .eq("id", categoryId)
    .eq("restaurant_id", restaurantId);

  if (deleteError) {
    if (deleteError.code === "23503") {
      return {
        ok: false,
        error: "Move or remove its items first.",
      };
    }
    console.error("Category delete failed:", deleteError.message);
    return {
      ok: false,
      error: mapDbError(
        deleteError,
        "Could not delete category. Please try again."
      ),
    };
  }

  revalidatePath("/admin/menu");
  revalidatePublicSite();
  return { ok: true, id: categoryId };
}
