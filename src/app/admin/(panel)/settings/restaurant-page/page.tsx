import { Suspense } from "react";
import { getAdminContext } from "@/lib/admin/getAdminContext";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RestaurantPageForm } from "@/components/admin/restaurant-page/RestaurantPageForm";
import type {
  RestaurantGalleryRow,
  RestaurantProfileRow,
  RestaurantRow,
} from "@/types/database";

async function RestaurantPageContent() {
  const context = await getAdminContext();

  if (!context.restaurant) {
    return null;
  }

  const supabase = await createSupabaseServerClient();

  const [restaurantRes, profileRes, galleryRes] = await Promise.all([
    supabase
      .from("restaurants")
      .select("id, name, slug, logo_url, phone, address")
      .eq("id", context.restaurant.id)
      .single(),
    supabase
      .from("restaurant_profile")
      .select(
        "restaurant_id, tagline, about, features, map_url, whatsapp, instagram_url, facebook_url, timings, gstin, fssai, bill_prefix, bill_footer, tax_label, show_gst_split, public_menu_enabled, public_menu_show_prices, public_menu_hide_unavailable, landing_enabled, business_day_start, created_at, updated_at"
      )
      .eq("restaurant_id", context.restaurant.id)
      .single(),
    supabase
      .from("restaurant_gallery")
      .select("id, restaurant_id, image_url, sort_order, created_at")
      .eq("restaurant_id", context.restaurant.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  if (
    restaurantRes.error ||
    !restaurantRes.data ||
    profileRes.error ||
    !profileRes.data ||
    galleryRes.error
  ) {
    return (
      <div className="rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
        <h1 className="text-headline-md font-bold text-on-surface">
          Restaurant Page
        </h1>
        <p className="mt-2 text-body-md text-on-surface-variant">
          Could not load restaurant page settings. Please make sure migration
          010 has been run, then refresh the page.
        </p>
      </div>
    );
  }

  return (
    <RestaurantPageForm
      restaurant={
        restaurantRes.data as Pick<
          RestaurantRow,
          "id" | "name" | "slug" | "logo_url" | "phone" | "address"
        >
      }
      profile={profileRes.data as RestaurantProfileRow}
      initialGallery={(galleryRes.data ?? []) as RestaurantGalleryRow[]}
    />
  );
}

function RestaurantPageSkeleton() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <div className="h-14 w-64 animate-pulse rounded-md bg-surface-container" />
      <div className="h-64 animate-pulse rounded-lg bg-surface-container" />
      <div className="h-72 animate-pulse rounded-lg bg-surface-container" />
      <div className="h-80 animate-pulse rounded-lg bg-surface-container" />
    </div>
  );
}

export default function AdminRestaurantPageEditor() {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <Suspense fallback={<RestaurantPageSkeleton />}>
        <RestaurantPageContent />
      </Suspense>
    </div>
  );
}
