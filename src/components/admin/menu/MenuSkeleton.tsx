import { Skeleton } from "@/components/ui/skeleton";

export function MenuSkeleton() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-5 w-72 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-12 w-40" />
          <Skeleton className="hidden h-12 w-32 lg:block" />
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Skeleton className="h-12 w-full lg:max-w-xs" />
        <div className="flex gap-2 overflow-hidden">
          <Skeleton className="h-12 w-20 rounded-full" />
          <Skeleton className="h-12 w-28 rounded-full" />
          <Skeleton className="h-12 w-24 rounded-full" />
          <Skeleton className="h-12 w-24 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col gap-4 rounded-lg border border-outline-variant bg-surface-card p-4 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <Skeleton className="h-20 w-20 shrink-0 rounded-md" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-9 w-20" />
              </div>
              <Skeleton className="h-12 w-12 shrink-0 rounded-md" />
            </div>
            <div className="flex items-center justify-between border-t border-outline-variant pt-3">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-8 w-14 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
