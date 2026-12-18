import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { findPage } from "@/content/site/pages";
import { formatDate } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { cn } from "@/lib/utils";
import { admissionStatus } from "@/modules/site/admission-status";
import { AdmissionLine } from "@/modules/site/components/admission-line";
import { SiteBlocks } from "@/modules/site/components/blocks";
import { InnerBody, PageHero } from "@/modules/site/components/inner-page";
import { getPublicRounds } from "@/modules/site/data";

const PATH = "/admissions";

export async function generateMetadata(): Promise<Metadata> {
  const page = findPage(PATH);
  return { title: page?.title ?? "Admissions", description: page?.lead };
}

/**
 * Admissions: where they stand today, the rounds open or about to open (from
 * the admission rounds the office publishes), then the overview.
 */
export default async function AdmissionsPage() {
  const page = findPage(PATH);
  const [rounds, settings] = await Promise.all([
    getPublicRounds(),
    getDateSettings(),
  ]);
  const date = (iso: string) => formatDate(iso, settings.calendar, "long");
  const status = admissionStatus(rounds);

  return (
    <>
      <PageHero title={page?.title ?? "Admissions"} lead={page?.lead}>
        <AdmissionLine status={status} className="text-[16px]" />
      </PageHero>
      <InnerBody path={PATH}>
        <section aria-labelledby="rounds" className="space-y-5">
          <h2
            id="rounds"
            className="font-serif text-[26px] leading-tight sm:text-[30px]"
          >
            {rounds.length > 0
              ? "Open for applications"
              : "No admissions are open"}
          </h2>
          {rounds.length === 0 ? (
            <p className="max-w-[68ch] text-muted-foreground">
              We post the dates for the next admissions on the notices page as
              soon as they are set. You can still ask the admissions office
              about a seat in any grade.
            </p>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {rounds.map((round) => (
                <li
                  key={round.id}
                  className="grid gap-4 py-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-10"
                >
                  <div className="min-w-0 space-y-1.5">
                    <h3 className="font-serif text-[22px] leading-snug">
                      {round.title}
                    </h3>
                    <p className="text-[15px]">
                      {[
                        round.level.name,
                        round.program.name,
                        round.year.name,
                        round.term?.name,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p
                      className={cn(
                        "text-[15px] tabular-nums",
                        round.state === "open"
                          ? "text-hi-fg"
                          : "text-muted-foreground",
                      )}
                    >
                      {round.state === "open"
                        ? `Open until ${date(round.closes_on)}`
                        : `Opens on ${date(round.opens_on)}, closes ${date(round.closes_on)}`}
                      {round.seats !== null ? ` · ${round.seats} seats` : ""}
                    </p>
                    {round.description ? (
                      <p className="max-w-[68ch] pt-1 text-[15px] whitespace-pre-line text-muted-foreground">
                        {round.description}
                      </p>
                    ) : null}
                  </div>
                  {round.state === "open" ? (
                    <Link
                      href="/apply"
                      className={cn(buttonVariants(), "h-10 px-4 text-[15px]")}
                    >
                      Apply online
                      <span className="sr-only"> for {round.title}</span>
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
        {page ? <SiteBlocks blocks={page.blocks} /> : null}
      </InnerBody>
    </>
  );
}
