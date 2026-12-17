import { CalendarXIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { BackToCalendar } from "@/modules/admin/calendar/components/year-detail";

export default function YearNotFound() {
  return (
    <>
      <BackToCalendar />
      <EmptyState
        icon={<CalendarXIcon />}
        title="This academic year doesn't exist"
        action={
          <Link
            href="/admin/calendar"
            className={buttonVariants({ variant: "outline" })}
          >
            See all years
          </Link>
        }
      >
        It may have been deleted, or the link is wrong.
      </EmptyState>
    </>
  );
}
