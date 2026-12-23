import { Suspense } from "react";
import { getAdminContext } from "@/lib/admin/getAdminContext";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchOrdersBoard } from "@/lib/admin/ordersBoard";
import { OrdersBoard } from "@/components/admin/orders/OrdersBoard";
import { Skeleton } from "@/components/ui/skeleton";

async function OrdersContent() {
  const context = await getAdminContext();

  if (!context.restaurant) {
    return null;
  }

  const supabase = await createSupabaseServerClient();

  let boardData = null;
  let soundAlertsEnabled = true;

  try {
    const [loadedBoard, settingsRes] = await Promise.all([
      fetchOrdersBoard(supabase, context.restaurant.id),
      supabase
        .from("restaurant_settings")
        .select("sound_alerts")
        .eq("restaurant_id", context.restaurant.id)
        .maybeSingle(),
    ]);

    boardData = loadedBoard;
    soundAlertsEnabled = settingsRes.data?.sound_alerts ?? true;
  } catch {
    boardData = null;
  }

  if (!boardData) {
    return (
      <section className="flex flex-col gap-2">
        <h1 className="text-headline-lg font-bold text-on-surface">
          Live Table Orders
        </h1>
        <div className="rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
          <p className="text-body-md text-on-surface-variant">
            Could not load orders right now. Please refresh the page and try
            again.
          </p>
        </div>
      </section>
    );
  }

  return (
    <OrdersBoard
      restaurantId={context.restaurant.id}
      soundAlertsEnabled={soundAlertsEnabled}
      initialData={boardData}
    />
  );
}

function OrdersSkeleton() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-5 w-72 max-w-full" />
        </div>
        <Skeleton className="h-12 w-36 rounded-full" />
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-24 rounded-lg" />
      </div>

      <div className="flex gap-2">
        <Skeleton className="h-12 w-24 rounded-full" />
        <Skeleton className="h-12 w-28 rounded-full" />
        <Skeleton className="h-12 w-32 rounded-full" />
        <Skeleton className="h-12 w-24 rounded-full" />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-80 rounded-lg" />
        <Skeleton className="h-80 rounded-lg" />
        <Skeleton className="h-80 rounded-lg" />
      </div>
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<OrdersSkeleton />}>
      <OrdersContent />
    </Suspense>
  );
}
