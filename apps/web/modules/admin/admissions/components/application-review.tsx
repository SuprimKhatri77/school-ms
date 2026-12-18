import { ArrowLeftIcon } from "@phosphor-icons/react/ssr";
import type {
  Section,
  StaffApplicationDetail,
  StaffApplicationEvent,
} from "@repo/types";
import Link from "next/link";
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
import { Details, shown } from "@/modules/apply/components/application-detail";
import { APPLICATION_STATUS_LABEL, EVENT_LABEL } from "@/modules/apply/rules";
import { applicationsHref } from "../rules";
import { ApplicationDecisions } from "./application-decisions";
import { AddNoteForm, StaffDocuments } from "./application-staff-parts";

const STAFF_EVENT_LABEL: Record<StaffApplicationEvent["action"], string> = {
  ...EVENT_LABEL,
  note: "Note",
};

export function BackToQueue({ roundId }: { roundId?: string }) {
  return (
    <Link
      href={applicationsHref(roundId)}
      className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon aria-hidden className="size-3.5" />
      Applications
    </Link>
  );
}

function History({
  detail,
  settings,
}: {
  detail: StaffApplicationDetail;
  settings: DateSettings;
}) {
  return (
    <section aria-labelledby="history-heading" className="space-y-3">
      <h2 id="history-heading" className="text-[15px] font-semibold">
        History
      </h2>
      {detail.events.length > 0 ? (
        <ol className="max-w-3xl divide-y divide-border border-y border-border">
          {detail.events.map((event, index) => (
            <li
              key={`${event.action}-${event.created_at}-${index}`}
              className="py-2.5 text-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span>
                  <span className="font-medium">
                    {STAFF_EVENT_LABEL[event.action]}
                  </span>
                  <span className="text-muted-foreground">
                    {" "}
                    · {event.actor_name ?? "Deleted user"}
                  </span>
                </span>
                <time
                  dateTime={event.created_at}
                  className="text-muted-foreground tabular-nums"
                >
                  {formatDateTime(event.created_at, settings)}
                </time>
              </div>
              {event.note ? (
                <p className="mt-1 text-[13px] whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">
                  {event.note}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">Nothing yet.</p>
      )}
      <AddNoteForm applicationId={detail.id} />
    </section>
  );
}

/**
 * One submitted application for staff: who and what, the round's seats, the
 * decisions open now, the answers and documents, and the history with notes.
 */
export function ApplicationReviewView({
  detail,
  sections,
  settings,
}: {
  detail: StaffApplicationDetail;
  sections: Section[];
  settings: DateSettings;
}) {
  const { round } = detail;
  const status = APPLICATION_STATUS_LABEL[detail.status];

  return (
    <div className="flex flex-col gap-6">
      <BackToQueue roundId={round.id} />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-[21px] leading-7 font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">
            {detail.student_name ?? "Unnamed applicant"}
          </h1>
          <Status tone={status.tone}>{status.label}</Status>
          <p className="text-sm text-muted-foreground">
            <Link
              href={`/admin/admissions/${round.id}`}
              className="text-foreground underline-offset-2 hover:underline"
            >
              {round.title}
            </Link>{" "}
            · {round.program.name} · {round.level.name} · {round.year.name}
            {round.term ? ` · ${round.term.name}` : ""}
          </p>
          <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
            Applied by {detail.applicant.name} (
            <a
              href={`mailto:${detail.applicant.email}`}
              className="underline-offset-2 hover:underline"
            >
              {detail.applicant.email}
            </a>
            )
            {detail.submitted_at
              ? ` · submitted ${formatDateTime(detail.submitted_at, settings)}`
              : ""}
          </p>
        </div>
        <ApplicationDecisions detail={detail} sections={sections} />
      </header>

      <dl className="flex flex-wrap gap-x-7 gap-y-2">
        <div className="grid">
          <dt className="text-[12.5px] text-muted-foreground">Seats</dt>
          <dd className="text-[15px] font-semibold tabular-nums">
            {round.seats === null
              ? `${round.accepted} taken, no limit`
              : `${round.accepted} of ${round.seats} taken`}
          </dd>
        </div>
        {detail.enrollment ? (
          <div className="grid">
            <dt className="text-[12.5px] text-muted-foreground">Enrolled in</dt>
            <dd className="text-[15px] font-semibold">
              <Link
                href={`/admin/sections/${detail.enrollment.section.id}`}
                className="underline underline-offset-2"
              >
                {round.level.name} · {detail.enrollment.section.name}
              </Link>
            </dd>
          </div>
        ) : null}
      </dl>

      <section aria-labelledby="student-heading" className="space-y-3">
        <h2 id="student-heading" className="text-[15px] font-semibold">
          Student
        </h2>
        <Details
          items={[
            { label: "Student name", value: detail.student_name ?? "" },
            {
              label: "Date of birth",
              value: detail.date_of_birth
                ? formatDate(detail.date_of_birth, settings.calendar)
                : "",
            },
          ]}
        />
      </section>
      <section aria-labelledby="guardian-heading" className="space-y-3">
        <h2 id="guardian-heading" className="text-[15px] font-semibold">
          Parent or guardian
        </h2>
        <Details
          items={[
            { label: "Guardian name", value: detail.guardian_name ?? "" },
            { label: "Guardian phone", value: detail.guardian_phone ?? "" },
            { label: "Address", value: detail.address ?? "", wide: true },
          ]}
        />
      </section>
      {detail.fields.length > 0 ? (
        <section aria-labelledby="questions-heading" className="space-y-3">
          <h2 id="questions-heading" className="text-[15px] font-semibold">
            Questions
          </h2>
          <Details
            items={detail.fields.map((field) => ({
              label: field.label,
              value: shown(field, detail.answers[field.id], settings),
              wide: field.kind === "long_text",
            }))}
          />
        </section>
      ) : null}
      {detail.documents.length > 0 ? (
        <StaffDocuments
          applicationId={detail.id}
          documents={detail.documents}
        />
      ) : null}
      <History detail={detail} settings={settings} />
    </div>
  );
}

/** The page's shape while an application loads. */
export function ApplicationReviewSkeleton() {
  return (
    <LoadingRegion label="the application" className="flex flex-col gap-6">
      <SkeletonText className="w-24" />
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-56" />
          <SkeletonText className="w-16" />
          <SkeletonText className="w-80 max-w-full" />
          <SkeletonText className="w-64 max-w-full" />
        </div>
        <Skeleton className="h-[34px] w-64 max-w-full" />
      </div>
      <div className="flex flex-wrap gap-7">
        {[0, 1].map((fact) => (
          <div key={fact} className="space-y-1.5">
            <SkeletonText className="h-3 w-16" />
            <SkeletonText className="h-4 w-28" />
          </div>
        ))}
      </div>
      {[0, 1, 2].map((section) => (
        <div key={section} className="max-w-3xl space-y-3">
          <SkeletonText className="h-4 w-32" />
          <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {[0, 1].map((item) => (
              <div key={item} className="space-y-1.5">
                <SkeletonText className="h-3 w-24" />
                <SkeletonText className="h-4 w-40" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </LoadingRegion>
  );
}
