import { Suspense } from "react";
import { getAdminContext } from "@/lib/admin/getAdminContext";
import { fetchActiveTablesWithStatus } from "@/app/admin/(panel)/qr/actions";
import { QrCardGrid } from "@/components/admin/qr/QrCardGrid";
import { Skeleton } from "@/components/ui/skeleton";

async function QrContent() {
  const context = await getAdminContext();

  if (!context.restaurant) {
    return null;
  }

  const tables = await fetchActiveTablesWithStatus(context.restaurant.id);

  if (tables === null) {
    return (
      <section className="flex flex-col gap-2">
        <h1 className="text-headline-lg font-bold text-on-surface">
          Table QR Codes
        </h1>
        <div className="rounded-lg border border-outline-variant bg-surface-card p-6 shadow-sm">
          <p className="text-body-md text-on-surface-variant">
            Could not load your tables right now. Please refresh the page and
            try again.
          </p>
        </div>
      </section>
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

  return (
    <QrCardGrid
      restaurantName={context.restaurant.name}
      restaurantSlug={context.restaurant.slug}
      logoUrl={context.restaurant.logo_url}
      appUrl={appUrl}
      initialTables={tables}
    />
  );
}

function QrSkeleton() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-5 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-12 w-44" />
          <Skeleton className="h-12 w-28" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
        <Skeleton className="h-48 rounded-lg lg:col-span-2" />
        <Skeleton className="h-64 rounded-lg" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-80 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

export default function AdminQrPage() {
  return (
    <Suspense fallback={<QrSkeleton />}>
      <QrContent />
    </Suspense>
  );
}
