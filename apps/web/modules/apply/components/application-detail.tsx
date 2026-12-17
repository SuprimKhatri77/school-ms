import { ArrowLeftIcon } from "@phosphor-icons/react/ssr";
import type { ApplicationDetail, PublicField } from "@repo/types";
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
import {
  answerText,
  APPLICATION_STATUS_LABEL,
  APPLICATION_STATUS_TEXT,
  EVENT_LABEL,
} from "../rules";
import { DeleteDraftButton, WithdrawButton } from "./application-actions";
import { ApplicationForm } from "./application-form";

export function BackToApplications() {
  return (
    <Link
      href="/apply"
      className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon aria-hidden className="size-3.5" />
      Applications
    </Link>
  );
}

/** One answer for the read-only view; dates are shown in the school's calendar. */
function shown(
  field: Pick<PublicField, "kind">,
  value: string | number | boolean | null | undefined,
  settings: DateSettings,
): string {
  const text = answerText(field, value);
  if (text === "") return "";
  return field.kind === "date" ? formatDate(text, settings.calendar) : text;
}

function Details({
  items,
}: {
  items: { label: string; value: string; wide?: boolean }[];
}) {
  return (
    <dl className="grid max-w-3xl gap-x-8 gap-y-3 sm:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.label}
          className={item.wide ? "grid sm:col-span-2" : "grid"}
        >
          <dt className="text-[12.5px] text-muted-foreground">{item.label}</dt>
          <dd className="text-sm whitespace-pre-line [overflow-wrap:anywhere]">
            {item.value || (
              <>
                <span aria-hidden className="text-muted-foreground">
                  —
                </span>
                <span className="sr-only">Not answered</span>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** What the application says, read-only. */
function ReadOnlyView({
  application,
  settings,
}: {
  application: ApplicationDetail;
  settings: DateSettings;
}) {
  return (
    <>
      <section aria-labelledby="student-heading" className="space-y-3">
        <h2 id="student-heading" className="text-[15px] font-semibold">
          Student
        </h2>
        <Details
          items={[
            { label: "Student name", value: application.student_name ?? "" },
            {
              label: "Date of birth",
              value: application.date_of_birth
                ? formatDate(application.date_of_birth, settings.calendar)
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
            { label: "Guardian name", value: application.guardian_name ?? "" },
            {
              label: "Guardian phone",
              value: application.guardian_phone ?? "",
            },
            { label: "Address", value: application.address ?? "", wide: true },
          ]}
        />
      </section>
      {application.fields.length > 0 ? (
        <section aria-labelledby="questions-heading" className="space-y-3">
          <h2 id="questions-heading" className="text-[15px] font-semibold">
            Questions
          </h2>
          <Details
            items={application.fields.map((field) => ({
              label: field.label,
              value: shown(field, application.answers[field.id], settings),
              wide: field.kind === "long_text",
            }))}
          />
        </section>
      ) : null}
    </>
  );
}

/** The documents the round asks for; uploading comes later. */
function Documents({ application }: { application: ApplicationDetail }) {
  if (application.documents.length === 0) return null;
  return (
    <section aria-labelledby="documents-heading" className="space-y-3">
      <div className="space-y-1">
        <h2 id="documents-heading" className="text-[15px] font-semibold">
          Documents
        </h2>
        <p className="text-[13px] text-muted-foreground">
          You&apos;ll upload these here soon.
        </p>
      </div>
      <ul className="max-w-3xl divide-y divide-border border-y border-border">
        {application.documents.map((document) => (
          <li key={document.id} className="py-2.5">
            <p className="text-sm">
              {document.name}
              <span className="text-muted-foreground">
                {" "}
                · {document.required ? "Required" : "Optional"}
              </span>
            </p>
            {document.help ? (
              <p className="text-[13px] text-muted-foreground">
                {document.help}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function History({
  application,
  settings,
}: {
  application: ApplicationDetail;
  settings: DateSettings;
}) {
  if (application.events.length === 0) return null;
  return (
    <section aria-labelledby="history-heading" className="space-y-3">
      <h2 id="history-heading" className="text-[15px] font-semibold">
        History
      </h2>
      <ol className="max-w-3xl divide-y divide-border border-y border-border">
        {application.events.map((event, index) => (
          <li
            key={`${event.action}-${event.created_at}-${index}`}
            className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5 text-sm"
          >
            <span className="font-medium">{EVENT_LABEL[event.action]}</span>
            <time
              dateTime={event.created_at}
              className="text-muted-foreground tabular-nums"
            >
              {formatDateTime(event.created_at, settings)}
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * One application as its own page: a form while it's a draft that can still
 * be sent, otherwise what was sent, where it stands and its history.
 */
export function ApplicationDetailView({
  application,
  settings,
}: {
  application: ApplicationDetail;
  settings: DateSettings;
}) {
  const { round } = application;
  const status = APPLICATION_STATUS_LABEL[application.status];
  const isDraft = application.status === "draft";

  return (
    <div className="flex flex-col gap-6">
      <BackToApplications />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-[21px] leading-7 font-semibold tracking-[-0.01em]">
            {round.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {round.program.name} · {round.level.name} · {round.year.name}
            {round.term ? ` · ${round.term.name}` : ""}
          </p>
          <Status tone={status.tone}>{status.label}</Status>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isDraft ? <DeleteDraftButton id={application.id} /> : null}
          {application.withdrawable ? (
            <WithdrawButton id={application.id} />
          ) : null}
        </div>
      </header>

      {isDraft ? null : (
        <p className="max-w-prose text-sm">
          {APPLICATION_STATUS_TEXT[application.status]}
        </p>
      )}

      {application.editable ? (
        <>
          <ApplicationForm
            key={application.updated_at}
            application={application}
            closesOn={formatDate(round.closes_on, settings.calendar)}
          />
          <Documents application={application} />
        </>
      ) : (
        <>
          {isDraft ? (
            <p
              role="note"
              className="max-w-prose rounded-md border border-border bg-tint px-3 py-2 text-[13px]"
            >
              This round isn&apos;t taking applications any more, so this draft
              can&apos;t be submitted.
            </p>
          ) : null}
          <ReadOnlyView application={application} settings={settings} />
          {isDraft ? <Documents application={application} /> : null}
          <History application={application} settings={settings} />
        </>
      )}
    </div>
  );
}

/** The page's shape while an application loads: header, then a form. */
export function ApplicationDetailSkeleton() {
  return (
    <LoadingRegion label="the application" className="flex flex-col gap-6">
      <SkeletonText className="w-24" />
      <div className="space-y-1.5">
        <Skeleton className="h-6 w-56" />
        <SkeletonText className="w-64" />
        <SkeletonText className="w-16" />
      </div>
      {[0, 1].map((section) => (
        <div key={section} className="max-w-3xl space-y-4">
          <SkeletonText className="h-4 w-32" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Skeleton className="h-[52px] w-full" />
            <Skeleton className="h-[52px] w-full" />
          </div>
        </div>
      ))}
      <Skeleton className="h-[34px] w-48" />
    </LoadingRegion>
  );
}
