import { Suspense } from "react";
import { MenuApp } from "@/components/customer/MenuApp";
import { MenuSkeleton } from "@/components/customer/StateScreens";

async function CustomerMenuContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <MenuApp slug={slug} />
    </Suspense>
  );
}

export default function CustomerMenuPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <CustomerMenuContent params={params} />
    </Suspense>
  );
}
