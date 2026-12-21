import { Suspense, type ReactNode } from "react";
import { getAdminContext } from "@/lib/admin/getAdminContext";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminNav } from "@/components/admin/AdminNav";
import { NoRestaurantState } from "@/components/admin/NoRestaurantState";
import { ToastProvider } from "@/components/ui/toast";

async function AdminPanelShell({ children }: { children: ReactNode }) {
  const context = await getAdminContext();

  if (!context.restaurant) {
    return <NoRestaurantState email={context.user.email} />;
  }

  const supabase = await createSupabaseServerClient();
  const { data: settings } = await supabase
    .from("restaurant_settings")
    .select("accept_orders")
    .eq("restaurant_id", context.restaurant.id)
    .maybeSingle();

  const acceptOrders = settings?.accept_orders ?? true;

  return (
    <ToastProvider>
      <div className="flex min-h-screen flex-col bg-surface-admin text-on-surface lg:flex-row">
        <AdminNav
          restaurant={context.restaurant}
          acceptOrders={acceptOrders}
        />
        <main className="min-w-0 flex-1 px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-4 print:p-0 lg:p-8 lg:pb-12">
          <div className="mx-auto w-full max-w-7xl print:max-w-none">{children}</div>
        </main>
      </div>
    </ToastProvider>
  );
}

function AdminShellFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-admin p-4">
      <div className="rounded-lg border border-outline-variant bg-surface-card px-6 py-4 text-label-md font-semibold text-on-surface-variant shadow-sm">
        Loading admin panel…
      </div>
    </div>
  );
}

export default function AdminPanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<AdminShellFallback />}>
      <AdminPanelShell>{children}</AdminPanelShell>
    </Suspense>
  );
}
