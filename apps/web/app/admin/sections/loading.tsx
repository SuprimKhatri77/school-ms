import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

/** The sections page's shape while it loads: header, filters, table rows. */
export default function Loading() {
  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeaderSkeleton />
        <Skeleton className="h-[34px] w-36 shrink-0" />
      </div>
      <LoadingRegion label="sections" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Skeleton className="h-[34px] w-full sm:w-56" />
          <Skeleton className="h-[34px] w-full sm:w-56" />
        </div>
        <div className="overflow-hidden rounded-lg border border-border">
          <Skeleton className="h-9 w-full rounded-none" />
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="flex h-[46px] items-center gap-6 border-t border-border px-3"
            >
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3.5 w-32 max-w-full" />
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="ml-auto h-3.5 w-12" />
              <Skeleton className="h-3.5 w-10" />
            </div>
          ))}
        </div>
      </LoadingRegion>
    </>
  );
}
