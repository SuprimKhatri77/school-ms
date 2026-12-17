import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Status } from "@/components/ui/status";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { formatDate, formatDateTime } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { StartApplicationButton } from "@/modules/apply/components/application-actions";
import { getMyApplications } from "@/modules/apply/data";
import { APPLICATION_STATUS_LABEL } from "@/modules/apply/rules";
import { getPublicRounds } from "@/modules/site/data";

export const metadata: Metadata = { title: "Applications" };

/** Your applications to the school, and the rounds you can apply to. */
export default async function ApplyPage() {
  await requireUser(ROLE_RULES["/apply"]);
  const [applications, rounds, settings] = await Promise.all([
    getMyApplications(),
    getPublicRounds(),
    getDateSettings(),
  ]);
  const date = (iso: string) => formatDate(iso, settings.calendar, "medium");
  const byRound = new Map(
    applications.map((application) => [application.round.id, application]),
  );

  return (
    <>
      <PageHeader
        title="Applications"
        description="Apply for admission, and follow your applications."
      />

      <section aria-labelledby="mine-heading" className="space-y-3">
        <h2 id="mine-heading" className="text-[15px] font-semibold">
          Your applications
        </h2>
        {applications.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You haven&apos;t started an application yet.
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {applications.map((application) => {
              const { round } = application;
              const status = APPLICATION_STATUS_LABEL[application.status];
              return (
                <li key={application.id}>
                  <Link
                    href={`/apply/${application.id}`}
                    className="flex flex-col gap-1 py-3 hover:bg-hover sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                  >
                    <span className="min-w-0 space-y-0.5">
                      <span className="block text-sm font-semibold">
                        {round.title}
                      </span>
                      <span className="block text-sm">
                        {round.program.name} · {round.level.name} ·{" "}
                        {round.year.name}
                        {round.term ? ` · ${round.term.name}` : ""}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {application.student_name ?? "No name yet"} ·{" "}
                        {application.submitted_at
                          ? `Submitted ${formatDateTime(application.submitted_at, settings)}`
                          : `Last saved ${formatDateTime(application.updated_at, settings)}`}
                      </span>
                    </span>
                    <Status tone={status.tone} className="shrink-0">
                      {status.label}
                    </Status>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="open-heading" className="space-y-3">
        <h2 id="open-heading" className="text-[15px] font-semibold">
          Open rounds
        </h2>
        {rounds.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No round is taking applications right now.
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {rounds.map((round) => {
              const mine = byRound.get(round.id);
              return (
                <li
                  key={round.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                >
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="text-sm font-semibold">{round.title}</h3>
                    <p className="text-sm">
                      {round.program.name} · {round.level.name} ·{" "}
                      {round.year.name}
                      {round.term ? ` · ${round.term.name}` : ""}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {round.state === "open"
                        ? `Closes ${date(round.closes_on)}`
                        : `Opens ${date(round.opens_on)}`}
                      {round.seats !== null ? ` · ${round.seats} seats` : ""}
                    </p>
                  </div>
                  {round.state === "open" ? (
                    mine ? (
                      <Link
                        href={`/apply/${mine.id}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        {mine.status === "draft" ? "Continue" : "View"}
                        <span className="sr-only"> {round.title}</span>
                      </Link>
                    ) : (
                      <StartApplicationButton
                        roundId={round.id}
                        title={round.title}
                      />
                    )
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
