import { ClipboardTextIcon } from "@phosphor-icons/react/ssr";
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
import { formatDate } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { cn } from "@/lib/utils";
import { NewRoundButton } from "@/modules/admin/admissions/components/round-actions";
import { RoundFilters } from "@/modules/admin/admissions/components/round-filters";
import { getRoundsPage } from "@/modules/admin/admissions/data";
import { STATE_LABEL } from "@/modules/admin/admissions/rules";
import { getAcademicYears } from "@/modules/admin/calendar/data";
import { getPrograms } from "@/modules/admin/programs/data";

export const metadata: Metadata = {
  title: "Admissions",
};

const DESCRIPTION =
  "Rounds people apply through: one level of a program, open between two dates.";

function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1;
}

/** The list's address for a year (none for all years) and page. */
function href(yearId: string | undefined, page = 1) {
  const params = new URLSearchParams();
  if (yearId) params.set("year", yearId);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/admissions?${query}` : "/admin/admissions";
}

export default async function AdmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; page?: string }>;
}) {
  await requireUser(ROLE_RULES["/admin"]);
  const params = await searchParams;

  const [programs, years] = await Promise.all([
    getPrograms(),
    getAcademicYears(),
  ]);
  const missing = [
    programs.length === 0
      ? { what: "programs", href: "/admin/programs", name: "Programs" }
      : null,
    years.length === 0
      ? {
          what: "an academic year",
          href: "/admin/calendar",
          name: "Academic calendar",
        }
      : null,
  ].filter((item) => item !== null);
  if (missing.length > 0) {
    return (
      <>
        <PageHeader title="Admissions" description={DESCRIPTION} />
        <EmptyState
          icon={<ClipboardTextIcon />}
          title={`No ${missing.map((item) => item.what).join(" or ")} yet`}
        >
          A round admits to a level of a program in a year. Add{" "}
          {missing.map((item, index) => (
            <span key={item.href}>
              {index > 0 ? " and " : null}
              {item.what} under{" "}
              <Link
                href={item.href}
                className="underline underline-offset-2 hover:text-foreground"
              >
                {item.name}
              </Link>
            </span>
          ))}{" "}
          first.
        </EmptyState>
      </>
    );
  }

  // A year that doesn't exist (a stale link) shows all years.
  const parsedYear = z.uuid().safeParse(params.year);
  const year = parsedYear.success
    ? years.find((candidate) => candidate.id === parsedYear.data)
    : undefined;
  const page = parsePage(params.page);

  const [{ rounds, meta }, settings] = await Promise.all([
    getRoundsPage(year?.id, page),
    getDateSettings(),
  ]);
  if (meta.total > 0 && page > meta.total_pages) {
    redirect(href(year?.id, meta.total_pages));
  }

  const date = (iso: string) => formatDate(iso, settings.calendar, "medium");

  const add = (variant?: "default" | "outline") => (
    <NewRoundButton programs={programs} years={years} variant={variant} />
  );

  return (
    <>
      <PageHeader
        title="Admissions"
        description={DESCRIPTION}
        actions={
          <>
            <Link
              href="/admin/admissions/applications"
              className={buttonVariants({ variant: "outline" })}
            >
              Review applications
            </Link>
            {add(rounds.length > 0 ? "outline" : "default")}
          </>
        }
      />
      <RoundFilters years={years} yearId={year?.id ?? ""} />

      {rounds.length === 0 ? (
        <EmptyState
          icon={<ClipboardTextIcon />}
          title={
            year ? `No admission rounds in ${year.name}` : "No admission rounds"
          }
          action={add()}
        >
          A round is one level of a program that people can apply to between two
          dates.
        </EmptyState>
      ) : (
        <section aria-label="Admission rounds" className="space-y-3">
          <div className="relative overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[800px] border-collapse text-sm">
              <caption className="sr-only">Admission rounds</caption>
              <thead className="bg-tint text-left text-[12.5px] font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Round
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Admits to
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Period
                  </th>
                  <th scope="col" className="h-9 px-3 text-right font-medium">
                    Seats
                  </th>
                  <th scope="col" className="h-9 px-3 text-right font-medium">
                    Applied
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    State
                  </th>
                </tr>
              </thead>
              <tbody>
                {rounds.map((round) => {
                  const state = STATE_LABEL[round.state];
                  return (
                    <tr
                      key={round.id}
                      className="h-[46px] border-t border-border"
                    >
                      <th scope="row" className="px-3 text-left font-medium">
                        <Link
                          href={`/admin/admissions/${round.id}`}
                          className="hover:underline"
                        >
                          {round.title}
                        </Link>
                      </th>
                      <td className="px-3">
                        {round.program.name} · {round.level.name}
                        {round.term ? (
                          <span className="text-muted-foreground">
                            {" "}
                            · {round.term.name}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 whitespace-nowrap">
                        {date(round.opens_on)} – {date(round.closes_on)}
                      </td>
                      <td className="px-3 text-right tabular-nums">
                        {round.seats ?? (
                          <>
                            <span aria-hidden className="text-muted-foreground">
                              —
                            </span>
                            <span className="sr-only">no limit</span>
                          </>
                        )}
                      </td>
                      <td className="px-3 text-right whitespace-nowrap tabular-nums">
                        {round.counts.applied}
                        {round.counts.accepted > 0 ? (
                          <span className="text-muted-foreground">
                            {" "}
                            · {round.counts.accepted} accepted
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3">
                        <Status tone={state.tone}>{state.label}</Status>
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
                {meta.offset + 1}–{meta.offset + rounds.length} of {meta.total}
              </p>
              <div className="flex gap-2">
                {meta.page > 1 ? (
                  <Link
                    href={href(year?.id, meta.page - 1)}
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
                    href={href(year?.id, meta.page + 1)}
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
