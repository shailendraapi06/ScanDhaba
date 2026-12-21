import { Suspense } from "react";
import { getAdminContext } from "@/lib/admin/getAdminContext";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/admin/SettingsForm";
import type { RestaurantRow, RestaurantSettingsRow } from "@/types/database";

async function SettingsContent() {
  const context = await getAdminContext();

  if (!context.restaurant) {
    return null;
  }

  const supabase = await createSupabaseServerClient();

  const [restaurantResult, settingsResult] = await Promise.all([
    supabase
      .from("restaurants")
      .select("id, name, slug, logo_url, phone, address")
      .eq("id", context.restaurant.id)
      .single(),
    supabase
      .from("restaurant_settings")
      .select(
        "restaurant_id, upi_id, online_payment_enabled, counter_payment_enabled, tax_enabled, tax_percent, prices_include_tax, service_charge_percent, accept_orders, require_approval, sound_alerts, created_at, updated_at"
      )
      .eq("restaurant_id", context.restaurant.id)
      .single(),
  ]);

  if (restaurantResult.error || !restaurantResult.data) {
    return (
      <div className="rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
        <h1 className="text-headline-md font-bold text-on-surface">Settings</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">
          Could not load restaurant details. Please refresh the page and try again.
        </p>
      </div>
    );
  }

  if (settingsResult.error || !settingsResult.data) {
    return (
      <div className="rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
        <h1 className="text-headline-md font-bold text-on-surface">Settings</h1>
        <p className="mt-2 text-body-md text-on-surface-variant">
          Could not load restaurant settings. Please refresh the page and try again.
        </p>
      </div>
    );
  }

  return (
    <SettingsForm
      restaurant={
        restaurantResult.data as Pick<
          RestaurantRow,
          "id" | "name" | "slug" | "logo_url" | "phone" | "address"
        >
      }
      settings={settingsResult.data as RestaurantSettingsRow}
      email={context.user.email}
    />
  );
}

function SettingsSkeleton() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <div className="h-14 w-64 animate-pulse rounded-md bg-surface-container" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        <div className="h-80 animate-pulse rounded-lg bg-surface-container" />
        <div className="h-64 animate-pulse rounded-lg bg-surface-container" />
        <div className="h-64 animate-pulse rounded-lg bg-surface-container" />
        <div className="h-64 animate-pulse rounded-lg bg-surface-container" />
      </div>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <Suspense fallback={<SettingsSkeleton />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}
