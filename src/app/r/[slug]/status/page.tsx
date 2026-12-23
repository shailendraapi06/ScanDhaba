import { Suspense } from "react";
import { StatusScreen } from "@/components/customer/status/StatusScreen";

async function StatusContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[100dvh] max-w-[480px] items-center justify-center bg-surface px-6">
          <p className="text-body-md text-on-surface-variant">Loading order…</p>
        </main>
      }
    >
      <StatusScreen slug={slug} />
    </Suspense>
  );
}

export default function OrderStatusPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[100dvh] max-w-[480px] items-center justify-center bg-surface px-6">
          <p className="text-body-md text-on-surface-variant">Loading order…</p>
        </main>
      }
    >
      <StatusContent params={params} />
    </Suspense>
  );
}
