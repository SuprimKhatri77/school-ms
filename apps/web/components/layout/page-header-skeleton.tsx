import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

/** The page title's place while a page loads. */
export function PageHeaderSkeleton({
  description = true,
}: {
  description?: boolean;
}) {
  return (
    <div aria-hidden className="space-y-3">
      <Skeleton className="h-9 w-56" />
      {description ? <SkeletonText className="w-80" /> : null}
    </div>
  );
}
