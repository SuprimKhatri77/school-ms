import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

/** The subjects page's shape while it loads: header, filters, table rows. */
export default function Loading() {
  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeaderSkeleton />
        <Skeleton className="h-[34px] w-32 shrink-0" />
      </div>
      <LoadingRegion label="subjects" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <Skeleton className="h-[34px] w-full sm:max-w-xs" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="overflow-hidden rounded-lg border border-border">
          <Skeleton className="h-9 w-full rounded-none" />
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="flex h-[46px] items-center gap-6 border-t border-border px-3"
            >
              <Skeleton className="h-3.5 w-16" />
              <Skeleton className="h-3.5 w-48 max-w-full" />
              <Skeleton className="ml-auto h-3.5 w-10" />
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </div>
      </LoadingRegion>
    </>
  );
}
