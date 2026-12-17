import { LoadingRegion, SkeletonText } from "@/components/ui/skeleton";

/** The pane while the calendar's first page loads; the layout shows the rest. */
export default function Loading() {
  return (
    <LoadingRegion label="the calendar">
      <SkeletonText className="w-56" />
    </LoadingRegion>
  );
}
