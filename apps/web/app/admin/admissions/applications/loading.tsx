import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";

/** The queue's shape while it loads: back link, header, filters, rows. */
export default function Loading() {
  return (
    <>
      <SkeletonText className="w-24" />
      <PageHeaderSkeleton />
      <LoadingRegion label="applications" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Skeleton className="h-[34px] w-full sm:w-72" />
          <Skeleton className="h-[34px] w-full sm:w-56" />
        </div>
        <div className="overflow-hidden rounded-lg border border-border">
          <Skeleton className="h-9 w-full rounded-none" />
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="flex h-[46px] items-center gap-6 border-t border-border px-3"
            >
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3.5 w-52 max-w-full" />
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </div>
      </LoadingRegion>
    </>
  );
}
