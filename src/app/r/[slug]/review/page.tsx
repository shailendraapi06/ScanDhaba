import { Suspense } from "react";
import { ReviewScreen } from "@/components/customer/review/ReviewScreen";
import { MenuSkeleton } from "@/components/customer/StateScreens";

async function ReviewContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <ReviewScreen slug={slug} />
    </Suspense>
  );
}

export default function ReviewOrderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <ReviewContent params={params} />
    </Suspense>
  );
}
