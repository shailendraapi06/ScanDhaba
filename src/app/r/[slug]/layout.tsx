import { Suspense, type ReactNode } from "react";
import { CartProvider } from "@/components/customer/CartProvider";
import { MenuSkeleton } from "@/components/customer/StateScreens";

async function CustomerCartShell({
  params,
  children,
}: {
  params: Promise<{ slug: string }>;
  children: ReactNode;
}) {
  const { slug } = await params;
  return <CartProvider slug={slug}>{children}</CartProvider>;
}

export default function CustomerRestaurantLayout({
  params,
  children,
}: {
  params: Promise<{ slug: string }>;
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <CustomerCartShell params={params}>{children}</CustomerCartShell>
    </Suspense>
  );
}
