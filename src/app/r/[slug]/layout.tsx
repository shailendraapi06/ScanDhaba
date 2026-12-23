import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { CartProvider } from "@/components/customer/CartProvider";
import { MenuProvider } from "@/lib/customer/useMenu";
import { MenuSkeleton } from "@/components/customer/StateScreens";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

async function CustomerProvidersShell({
  params,
  children,
}: {
  params: Promise<{ slug: string }>;
  children: ReactNode;
}) {
  const { slug } = await params;
  return (
    <MenuProvider slug={slug}>
      <CartProvider slug={slug}>{children}</CartProvider>
    </MenuProvider>
  );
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
      <CustomerProvidersShell params={params}>{children}</CustomerProvidersShell>
    </Suspense>
  );
}
