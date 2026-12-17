import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { siteContent } from "@/content/site";
import { todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { getPublicRounds } from "@/modules/site/data";
import { DateText } from "@/modules/site/components/date-text";
import { PageHeader } from "@/modules/site/components/page-header";

export const metadata: Metadata = { title: "Admissions" };

/** How to apply: the steps, the documents, the dates and the fee note. */
export default async function AdmissionsPage() {
  const { intro, steps, documents, keyDates, feeNote } = siteContent.admissions;
  const [settings, rounds] = await Promise.all([
    getDateSettings(),
    getPublicRounds(),
  ]);
  const today = todayIso(settings.timeZone);
  // The first date that is still ahead (today counts) is the one to watch.
  const next = [...keyDates]
    .sort((a, b) => a.date.localeCompare(b.date))
    .find((item) => item.date >= today);

  return (
    <>
      <PageHeader title="Admissions" lead={intro} />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-16">
        <div className="space-y-10">
          <section aria-labelledby="rounds" className="space-y-3">
            <h2 id="rounds" className="text-[15px] font-semibold">
              Open admissions
            </h2>
            {rounds.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No admission rounds are open right now.
              </p>
            ) : (
              <ul className="divide-y divide-border border-y border-border">
                {rounds.map((round) => (
                  <li
                    key={round.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
                  >
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm font-semibold">{round.title}</h3>
                      <p className="text-sm">
                        {round.program.name} · {round.level.name} ·{" "}
                        {round.year.name}
                        {round.term ? ` · ${round.term.name}` : ""}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {round.state === "open" ? (
                          <>
                            Open now · closes{" "}
                            <DateText iso={round.closes_on} plain />
                          </>
                        ) : (
                          <>
                            Opens <DateText iso={round.opens_on} plain />
                          </>
                        )}
                        {round.seats !== null ? ` · ${round.seats} seats` : ""}
                      </p>
                      {round.description ? (
                        <p className="line-clamp-3 max-w-prose text-sm whitespace-pre-line text-muted-foreground">
                          {round.description}
                        </p>
                      ) : null}
                    </div>
                    {round.state === "open" ? (
                      <Link
                        href="/apply"
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        Apply
                        <span className="sr-only"> to {round.title}</span>
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="steps" className="space-y-3">
            <h2 id="steps" className="text-[15px] font-semibold">
              How to apply
            </h2>
            <ol className="divide-y divide-border border-y border-border">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-4 py-3">
                  <span className="w-5 shrink-0 text-sm font-semibold text-primary tabular-nums">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold">{step.title}</h3>
                    <p className="text-sm text-muted-foreground">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="documents" className="space-y-3">
            <h2 id="documents" className="text-[15px] font-semibold">
              Documents to bring
            </h2>
            <ul className="list-disc space-y-1 pl-5 text-sm marker:text-muted-foreground">
              {documents.map((document) => (
                <li key={document}>{document}</li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-10">
          <section aria-labelledby="dates" className="space-y-3">
            <h2 id="dates" className="text-[15px] font-semibold">
              Key dates
            </h2>
            <ul className="divide-y divide-border border-y border-border">
              {keyDates.map((item) => {
                const isNext = item === next;
                return (
                  <li key={item.label} className="py-3">
                    <p className="flex items-center gap-1.5 text-sm font-medium">
                      {isNext ? (
                        <span
                          aria-hidden
                          className="size-1.5 shrink-0 rounded-full bg-hi"
                        />
                      ) : null}
                      {item.label}
                      {isNext ? (
                        <span className="sr-only"> (next date)</span>
                      ) : null}
                    </p>
                    <p className="text-sm">
                      <DateText iso={item.date} />
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="fees" className="space-y-3">
            <h2 id="fees" className="text-[15px] font-semibold">
              Fees
            </h2>
            <p className="max-w-prose text-sm">{feeNote}</p>
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/contact"
            >
              Contact the office
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
