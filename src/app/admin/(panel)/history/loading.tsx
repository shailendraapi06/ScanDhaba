import { Skeleton } from "@/components/ui/skeleton";

export default function AdminHistoryLoading() {
  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-5 w-72 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-12 w-28 rounded-md" />
          <Skeleton className="h-12 w-48 rounded-md" />
        </div>
      </div>

      <Skeleton className="h-12 w-56 rounded-md" />
      <Skeleton className="h-28 w-full rounded-lg" />
      <Skeleton className="h-80 w-full rounded-lg" />
    </div>
  );
}
