import { ArrowLeftIcon, ClipboardTextIcon } from "@phosphor-icons/react/ssr";
import { StaffApplicationStatusSchema } from "@repo/types";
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
import { formatDate, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { cn } from "@/lib/utils";
import { ApplicationFilters } from "@/modules/admin/admissions/components/application-filters";
import {
  getApplicationsPage,
  getRound,
  getRoundsPage,
} from "@/modules/admin/admissions/data";
import { applicationsHref } from "@/modules/admin/admissions/rules";
import { APPLICATION_STATUS_LABEL } from "@/modules/apply/rules";

export const metadata: Metadata = {
  title: "Applications",
};

function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1;
}

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ round?: string; status?: string; page?: string }>;
}) {
  await requireUser(ROLE_RULES["/admin"]);
  const params = await searchParams;

  const parsedRound = z.uuid().safeParse(params.round);
  const parsedStatus = StaffApplicationStatusSchema.safeParse(params.status);
  const status = parsedStatus.success ? parsedStatus.data : undefined;
  const page = parsePage(params.page);

  const [{ rounds }, settings] = await Promise.all([
    getRoundsPage(undefined, 1),
    getDateSettings(),
  ]);
  const roundId = parsedRound.success ? parsedRound.data : undefined;
  // A round past the 50 newest still filters, and the filter names it.
  const filterRounds =
    roundId && !rounds.some((round) => round.id === roundId)
      ? [
          ...rounds,
          ...[await getRound(roundId)].filter((round) => round !== null),
        ]
      : rounds;

  const { applications, meta } = await getApplicationsPage(
    roundId,
    status,
    page,
  );
  if (meta.total > 0 && page > meta.total_pages) {
    redirect(applicationsHref(roundId, status, meta.total_pages));
  }

  // The day an instant falls on where the school is.
  const day = (instant: string) =>
    formatDate(
      todayIso(settings.timeZone, new Date(instant)),
      settings.calendar,
      "medium",
    );
  const filtered = Boolean(roundId || status);

  return (
    <>
      <Link
        href="/admin/admissions"
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon aria-hidden className="size-3.5" />
        Admissions
      </Link>
      <PageHeader
        title="Applications"
        description="Submitted applications, oldest first. Open one to read it and decide."
      />
      <ApplicationFilters
        rounds={filterRounds}
        roundId={roundId ?? ""}
        status={status ?? ""}
      />

      {applications.length === 0 ? (
        <EmptyState
          icon={<ClipboardTextIcon />}
          title={
            filtered ? "No applications match" : "No applications submitted yet"
          }
          action={
            filtered ? (
              <Link
                href="/admin/admissions/applications"
                className={buttonVariants({ variant: "outline" })}
              >
                Clear filters
              </Link>
            ) : undefined
          }
        >
          {filtered
            ? "Try another round or status."
            : "Applications appear here once applicants submit them."}
        </EmptyState>
      ) : (
        <section aria-label="Applications" className="space-y-3">
          <div className="relative overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[800px] border-collapse text-sm">
              <caption className="sr-only">Applications</caption>
              <thead className="bg-tint text-left text-[12.5px] font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Student
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Applicant
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Round
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Submitted
                  </th>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {applications.map((application) => {
                  const state = APPLICATION_STATUS_LABEL[application.status];
                  return (
                    <tr
                      key={application.id}
                      className="h-[46px] border-t border-border"
                    >
                      <th scope="row" className="px-3 text-left font-medium">
                        <Link
                          href={`/admin/admissions/applications/${application.id}`}
                          className="hover:underline"
                        >
                          {application.student_name ?? (
                            <span className="font-normal text-muted-foreground">
                              Unnamed
                            </span>
                          )}
                        </Link>
                      </th>
                      <td className="px-3">
                        {application.applicant.name}
                        <span className="text-muted-foreground">
                          {" "}
                          · {application.applicant.email}
                        </span>
                      </td>
                      <td className="px-3">{application.round.name}</td>
                      <td className="px-3 whitespace-nowrap">
                        {application.submitted_at
                          ? day(application.submitted_at)
                          : "—"}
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
                {meta.offset + 1}–{meta.offset + applications.length} of{" "}
                {meta.total}
              </p>
              <div className="flex gap-2">
                {meta.page > 1 ? (
                  <Link
                    href={applicationsHref(roundId, status, meta.page - 1)}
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
                    href={applicationsHref(roundId, status, meta.page + 1)}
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
