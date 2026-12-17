import { PageHeaderSkeleton } from "@/components/layout/page-header-skeleton";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

/** The page's shape while it loads: header, your applications, open rounds. */
export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton />
      <LoadingRegion label="applications" className="flex flex-col gap-8">
        {[0, 1].map((section) => (
          <div key={section} className="space-y-3">
            <Skeleton className="h-4 w-40" />
            <div className="divide-y divide-border border-y border-border">
              {[0, 1].map((row) => (
                <div key={row} className="space-y-2 py-3">
                  <Skeleton className="h-3.5 w-56 max-w-full" />
                  <Skeleton className="h-3.5 w-72 max-w-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </LoadingRegion>
    </>
  );
}
