import { ClockCounterClockwiseIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Status } from "@/components/ui/status";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { formatDateTime } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { cn } from "@/lib/utils";
import {
  getActor,
  getImpersonationsPage,
  getUser,
} from "@/modules/admin/users/data";
import { impersonationOutcome } from "@/modules/admin/users/rules";

export const metadata: Metadata = {
  title: "View-as history",
};

const SearchParamsSchema = z.object({
  user: z.uuid().optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1).default(1),
});

/** The list's address for a user filter and page; defaults are left out. */
function href(user: string | undefined, page = 1): string {
  const params = new URLSearchParams();
  if (user) params.set("user", user);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/impersonations?${query}` : "/admin/impersonations";
}

const TITLE = "View-as history";
const DESCRIPTION =
  "Every time an admin viewed the app as someone else, with their reason. Each one was read-only and lasted at most 15 minutes.";

export default async function ImpersonationsPage({
  searchParams,
}: {
  searchParams: Promise<{ user?: string; page?: string }>;
}) {
  await requireUser(ROLE_RULES["/admin"]);
  const { user: userId, page } = SearchParamsSchema.parse(await searchParams);

  // A user id that matches no one is ignored, so the list never looks empty
  // for a reason the reader can't see.
  const target = userId ? await getUser(userId) : null;
  const filterId = target ? userId : undefined;

  const [history, actor, settings] = await Promise.all([
    getImpersonationsPage(filterId, page),
    getActor(),
    getDateSettings(),
  ]);

  if (!history) {
    return (
      <>
        <PageHeader title={TITLE} description={DESCRIPTION} />
        <EmptyState
          icon={<ClockCounterClockwiseIcon />}
          title="You can't see this"
        >
          Only superadmins and admins allowed to view as others can see this.
        </EmptyState>
      </>
    );
  }

  const { sessions, meta } = history;
  if (meta.total > 0 && page > meta.total_pages) {
    redirect(href(filterId, meta.total_pages));
  }
  const seesEveryone = actor?.roles.includes("superadmin") ?? false;

  return (
    <>
      <PageHeader title={TITLE} description={DESCRIPTION} />
      {!seesEveryone ? (
        <p className="text-sm text-muted-foreground">
          You see only the times you viewed as someone.
        </p>
      ) : null}
      {target ? (
        <p className="text-sm">
          Showing {target.name} only.{" "}
          <Link
            href={href(undefined)}
            className="underline underline-offset-2 hover:text-foreground"
          >
            Show everyone
          </Link>
        </p>
      ) : null}

      {sessions.length === 0 ? (
        <EmptyState
          icon={<ClockCounterClockwiseIcon />}
          title="Nothing here yet"
        >
          {seesEveryone
            ? target
              ? `No one has viewed as ${target.name} yet.`
              : "No one has viewed as another user yet."
            : target
              ? `You haven't viewed as ${target.name} yet.`
              : "You haven't viewed as anyone yet."}
        </EmptyState>
      ) : (
        <section aria-label="View-as history" className="space-y-3">
          <div className="relative overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">View-as history</caption>
              <thead className="bg-tint text-left text-[12.5px] font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Started
                  </th>
                  <th
                    scope="col"
                    className="hidden h-9 px-3 font-medium sm:table-cell"
                  >
                    Admin
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Viewed as
                  </th>
                  <th
                    scope="col"
                    className="hidden h-9 px-3 font-medium md:table-cell"
                  >
                    Reason
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Outcome
                  </th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => {
                  const outcome = impersonationOutcome(session);
                  return (
                    <tr
                      key={session.id}
                      className="border-t border-border align-top"
                    >
                      <td className="px-3 py-3 sm:whitespace-nowrap">
                        {formatDateTime(session.started_at, settings)}
                      </td>
                      <td className="hidden px-3 py-3 sm:table-cell">
                        {session.actor.name}
                      </td>
                      <td className="px-3 py-3">
                        <Link
                          href={`/admin/users/${session.target.id}`}
                          className="font-medium hover:underline"
                        >
                          {session.target.name}
                        </Link>
                        {/* The reason column is hidden on narrow screens. */}
                        <p className="mt-0.5 text-[12.5px] break-words text-muted-foreground md:hidden">
                          {session.reason}
                        </p>
                      </td>
                      <td className="hidden max-w-[360px] px-3 py-3 break-words md:table-cell">
                        {session.reason}
                      </td>
                      <td
                        className="px-3 py-3"
                        title={
                          session.ended_at
                            ? `Ended ${formatDateTime(session.ended_at, settings)}`
                            : undefined
                        }
                      >
                        <Status tone={outcome.tone}>{outcome.label}</Status>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {meta.total_pages > 1 ? (
            <nav
              aria-label="Pagination"
              className="flex items-center justify-between gap-3"
            >
              <p className="text-[13px] text-muted-foreground tabular-nums">
                {meta.offset + 1}–{meta.offset + sessions.length} of{" "}
                {meta.total}
              </p>
              <div className="flex gap-2">
                {meta.page > 1 ? (
                  <Link
                    href={href(filterId, meta.page - 1)}
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                    })}
                  >
                    Previous
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "opacity-50",
                    )}
                  >
                    Previous
                  </span>
                )}
                {meta.page < meta.total_pages ? (
                  <Link
                    href={href(filterId, meta.page + 1)}
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                    })}
                  >
                    Next
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "opacity-50",
                    )}
                  >
                    Next
                  </span>
                )}
              </div>
            </nav>
          ) : null}
        </section>
      )}
    </>
  );
}
