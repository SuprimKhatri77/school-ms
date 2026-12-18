import { ArrowLeftIcon } from "@phosphor-icons/react/ssr";
import type {
  AcademicYearListItem,
  AdmissionRoundDetail,
  ApplicationStatusCounts,
  ProgramListItem,
} from "@repo/types";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Hint } from "@/components/ui/hint";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import {
  formatDate,
  formatDateTime,
  type DateSettings,
} from "@/lib/dates/dates";
import { cn } from "@/lib/utils";
import { applicationsHref, formKey, STATE_LABEL } from "../rules";
import {
  DeleteRoundButton,
  EditRoundButton,
  PublishButton,
} from "./round-actions";
import { RoundFormEditor } from "./round-form-editor";

/** Back to the list; a year keeps the list on the year this round is in. */
export function BackToRounds({ yearId }: { yearId?: string }) {
  return (
    <Link
      href={yearId ? `/admin/admissions?year=${yearId}` : "/admin/admissions"}
      className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon aria-hidden className="size-3.5" />
      Admissions
    </Link>
  );
}

const STATUS_COUNTS: { key: keyof ApplicationStatusCounts; label: string }[] = [
  { key: "draft", label: "Draft" },
  { key: "submitted", label: "Submitted" },
  { key: "shortlisted", label: "Shortlisted" },
  { key: "waitlisted", label: "Waitlisted" },
  { key: "accepted", label: "Accepted" },
  { key: "rejected", label: "Rejected" },
  { key: "withdrawn", label: "Withdrawn" },
];

/**
 * One round as its own page: its facts, how many applications are where, and
 * the form people fill in.
 */
export function RoundDetailView({
  round,
  programs,
  years,
  settings,
}: {
  round: AdmissionRoundDetail;
  programs: ProgramListItem[];
  years: AcademicYearListItem[];
  settings: DateSettings;
}) {
  const state = STATE_LABEL[round.state];
  const date = (iso: string) => formatDate(iso, settings.calendar, "medium");

  const facts = [
    {
      label: "Admits to",
      value: `${round.program.name} · ${round.level.name}`,
    },
    {
      label: round.term ? "Year and term" : "Academic year",
      value: round.term
        ? `${round.year.name} · ${round.term.name}`
        : round.year.name,
    },
    {
      label: "Period",
      value: `${date(round.opens_on)} – ${date(round.closes_on)}`,
    },
    {
      label: "Seats",
      value: round.seats === null ? "No limit" : String(round.seats),
    },
    {
      label: "Published",
      value: round.published_at
        ? formatDateTime(round.published_at, settings)
        : "Not yet",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <BackToRounds yearId={round.year.id} />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          {/* No page header above it, so this names the page. */}
          <h1 className="text-[21px] leading-7 font-semibold tracking-[-0.01em]">
            {round.title}
          </h1>
          <Status tone={state.tone}>{state.label}</Status>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          <Hint label="Edit round">
            <EditRoundButton round={round} programs={programs} years={years} />
          </Hint>
          <DeleteRoundButton round={round} />
          <PublishButton round={round} />
        </div>
      </header>

      {round.description ? (
        <p className="max-w-prose text-sm whitespace-pre-line">
          {round.description}
        </p>
      ) : null}

      <dl className="flex flex-wrap gap-x-7 gap-y-2">
        {facts.map((fact) => (
          <div key={fact.label} className="grid">
            <dt className="text-[12.5px] text-muted-foreground">
              {fact.label}
            </dt>
            <dd className="text-[15px] font-semibold tabular">{fact.value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="applications-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="applications-heading" className="text-[15px] font-semibold">
            Applications
          </h2>
          <Link
            href={applicationsHref(round.id)}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Review applications
          </Link>
        </div>
        <dl className="flex flex-wrap gap-x-7 gap-y-2">
          {STATUS_COUNTS.map(({ key, label }) => {
            const count = round.status_counts[key];
            return (
              <div key={key} className="grid">
                <dt className="text-[12.5px] text-muted-foreground">{label}</dt>
                <dd
                  className={cn(
                    "text-[15px] font-semibold tabular-nums",
                    count === 0 && "font-normal text-muted-foreground",
                  )}
                >
                  {count > 0 && key !== "draft" ? (
                    <Link
                      href={applicationsHref(round.id, key)}
                      className="underline-offset-2 hover:underline"
                    >
                      {count}
                      <span className="sr-only"> {label} applications</span>
                    </Link>
                  ) : (
                    count
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      <section aria-labelledby="form-heading" className="space-y-3">
        <div className="space-y-1">
          <h2 id="form-heading" className="text-[15px] font-semibold">
            Application form
          </h2>
          <p className="max-w-prose text-[13px] text-muted-foreground">
            Every application already asks for the student&apos;s name, date of
            birth, guardian name and phone, and address. These are the extra
            questions and documents.
          </p>
        </div>
        <RoundFormEditor key={formKey(round)} round={round} />
      </section>
    </div>
  );
}

/** The page's shape while a round loads: header, facts, counts, form. */
export function RoundDetailSkeleton() {
  return (
    <LoadingRegion label="the round" className="flex flex-col gap-6">
      <SkeletonText className="w-20" />
      <div className="flex justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-56" />
          <SkeletonText className="w-16" />
        </div>
        <Skeleton className="h-[34px] w-36" />
      </div>
      <div className="flex flex-wrap gap-7">
        {[0, 1, 2, 3, 4].map((fact) => (
          <div key={fact} className="space-y-1.5">
            <SkeletonText className="h-3 w-16" />
            <SkeletonText className="h-4 w-28" />
          </div>
        ))}
      </div>
      <div className="space-y-3">
        <SkeletonText className="h-4 w-28" />
        <div className="flex flex-wrap gap-7">
          {[0, 1, 2, 3, 4, 5, 6].map((count) => (
            <div key={count} className="space-y-1.5">
              <SkeletonText className="h-3 w-16" />
              <SkeletonText className="h-4 w-6" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <SkeletonText className="h-4 w-36" />
        <SkeletonText className="w-96" />
        {[0, 1].map((row) => (
          <Skeleton key={row} className="h-40 w-full rounded-lg" />
        ))}
      </div>
    </LoadingRegion>
  );
}
