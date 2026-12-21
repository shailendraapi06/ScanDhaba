import { Suspense } from "react";
import { getAdminContext } from "@/lib/admin/getAdminContext";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MenuList } from "@/components/admin/menu/MenuList";
import { MenuSkeleton } from "@/components/admin/menu/MenuSkeleton";
import type { MenuCategoryRow, MenuItemRow } from "@/types/database";

async function MenuContent() {
  const context = await getAdminContext();

  if (!context.restaurant) {
    return null;
  }

  const supabase = await createSupabaseServerClient();

  const [categoriesResult, itemsResult] = await Promise.all([
    supabase
      .from("menu_categories")
      .select("id, restaurant_id, name, sort_order, created_at")
      .eq("restaurant_id", context.restaurant.id)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("menu_items")
      .select(
        "id, restaurant_id, category_id, name, description, price_paise, image_url, is_veg, is_popular, is_available, is_archived, sort_order, created_at"
      )
      .eq("restaurant_id", context.restaurant.id)
      .eq("is_archived", false)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  if (categoriesResult.error || itemsResult.error) {
    return (
      <section className="flex flex-col gap-2">
        <h1 className="text-headline-lg font-bold text-on-surface">Menu</h1>
        <div className="rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
          <p className="text-body-md text-on-surface-variant">
            Could not load your menu right now. Please refresh the page and try
            again.
          </p>
        </div>
      </section>
    );
  }

  const categories = (categoriesResult.data ?? []) as MenuCategoryRow[];
  const items = (itemsResult.data ?? []) as MenuItemRow[];

  return (
    <MenuList
      restaurantId={context.restaurant.id}
      initialCategories={categories}
      initialItems={items}
    />
  );
}

export default function AdminMenuPage() {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <MenuContent />
    </Suspense>
  );
}
