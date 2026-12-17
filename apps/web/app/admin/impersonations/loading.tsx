import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

/** The view-as history's shape while it loads: header and table rows. */
export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton />
      <LoadingRegion label="view-as history" className="flex flex-col gap-4">
        <div className="overflow-hidden rounded-lg border border-border">
          <Skeleton className="h-9 w-full rounded-none" />
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="flex h-[46px] items-center gap-6 border-t border-border px-3"
            >
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="ml-auto h-3.5 w-16" />
            </div>
          ))}
        </div>
      </LoadingRegion>
    </>
  );
}
