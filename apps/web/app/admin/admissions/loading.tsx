import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

/** The admissions page's shape while it loads: header, filter, table rows. */
export default function Loading() {
  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeaderSkeleton />
        <Skeleton className="h-[34px] w-32 shrink-0" />
      </div>
      <LoadingRegion label="admission rounds" className="flex flex-col gap-4">
        <Skeleton className="h-[34px] w-full sm:w-56" />
        <div className="overflow-hidden rounded-lg border border-border">
          <Skeleton className="h-9 w-full rounded-none" />
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="flex h-[46px] items-center gap-6 border-t border-border px-3"
            >
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3.5 w-36 max-w-full" />
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="ml-auto h-3.5 w-10" />
              <Skeleton className="h-3.5 w-14" />
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </div>
      </LoadingRegion>
    </>
  );
}
