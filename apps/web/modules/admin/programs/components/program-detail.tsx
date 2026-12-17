import { ArrowLeftIcon, PencilSimpleIcon } from "@phosphor-icons/react/ssr";
import type { CurriculumSubject, ProgramDetail, Subject } from "@repo/types";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Hint } from "@/components/ui/hint";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { CurriculumDialog } from "./curriculum-dialog";
import { LevelsDialog } from "./levels-dialog";
import { DeleteProgramButton } from "./program-actions";
import { EditProgramButton } from "./program-dialogs";

export function BackToPrograms() {
  return (
    <Link
      href="/admin/programs"
      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon aria-hidden className="size-3.5" />
      Programs
    </Link>
  );
}

const creditFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

/** A level's subjects in one line of text, electives marked. */
function Curriculum({ subjects }: { subjects: CurriculumSubject[] }) {
  if (subjects.length === 0) {
    return <span className="text-muted-foreground">No subjects yet</span>;
  }
  const total = subjects.reduce(
    (sum, subject) => sum + (subject.credit_hours ?? 0),
    0,
  );
  return (
    <>
      {subjects.map((subject, index) => (
        <span key={subject.subject_id}>
          {index > 0 ? ", " : null}
          {subject.name}
          {subject.is_elective ? (
            <span className="text-muted-foreground"> (elective)</span>
          ) : null}
        </span>
      ))}
      {total > 0 ? (
        <span className="text-muted-foreground tabular">
          {" "}
          · {creditFormat.format(total)} credits
        </span>
      ) : null}
    </>
  );
}

/**
 * One program in the pane beside the list: its name and actions, a strip of
 * facts, and its levels in order with each level's curriculum.
 */
export function ProgramDetailView({
  program,
  subjects,
}: {
  program: ProgramDetail;
  /** The active subjects, for the curriculum picker. */
  subjects: Subject[];
}) {
  const subjectCount = new Set(
    program.levels.flatMap((level) => level.subjects.map((s) => s.subject_id)),
  ).size;

  const facts = [
    {
      label: "Moves up",
      value: program.advances_by === "year" ? "Every year" : "Every term",
    },
    { label: "Levels", value: String(program.levels.length) },
    { label: "Subjects", value: String(subjectCount) },
  ];

  const editLevels = (
    <LevelsDialog
      program={program}
      trigger={
        <Button variant="outline" size="sm">
          Edit levels
        </Button>
      }
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex min-w-0 items-center gap-2 text-lg leading-7 font-semibold tracking-[-0.01em]">
          <span className="truncate">{program.name}</span>
          <span className="shrink-0 font-mono text-sm font-normal text-muted-foreground">
            {program.code}
          </span>
          {program.is_active ? null : (
            <Status tone="neutral" className="shrink-0">
              Retired
            </Status>
          )}
        </h2>
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          <Hint label="Edit program">
            <EditProgramButton program={program} />
          </Hint>
          <Hint label="Delete program: hold, or press twice">
            <DeleteProgramButton program={program} />
          </Hint>
        </div>
      </header>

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

      {program.description ? (
        <p className="max-w-prose text-sm text-muted-foreground">
          {program.description}
        </p>
      ) : null}

      <section aria-labelledby="levels-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="levels-heading" className="text-[15px] font-semibold">
            Levels and curriculum
          </h3>
          {program.levels.length > 0 ? editLevels : null}
        </div>

        {program.levels.length === 0 ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">
              No levels yet. Add them in order, such as Grade 1 to Grade 10.
            </p>
            {editLevels}
          </div>
        ) : (
          <ol className="divide-y divide-border">
            {program.levels.map((level) => (
              <li
                key={level.id}
                // Phones: the subjects go on their own line under the level name.
                className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-0.5 py-2.5 text-sm sm:flex"
              >
                <div className="flex gap-2.5 sm:w-40 sm:shrink-0">
                  <span className="w-5 text-right text-muted-foreground tabular">
                    {level.position}
                  </span>
                  <span className="min-w-0 font-medium">{level.name}</span>
                </div>
                <p className="col-span-1 row-start-2 min-w-0 pl-[30px] sm:flex-1 sm:pt-px sm:pl-0">
                  <Curriculum subjects={level.subjects} />
                </p>
                <Hint
                  label="Edit subjects"
                  className="col-start-2 row-span-2 row-start-1 shrink-0"
                >
                  <CurriculumDialog
                    level={level}
                    subjects={subjects}
                    trigger={
                      <Button
                        variant="ghost"
                        size="action"
                        aria-label={`Edit subjects of ${level.name}`}
                      >
                        <PencilSimpleIcon aria-hidden />
                      </Button>
                    }
                  />
                </Hint>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

/** The pane's shape while a program loads: header, facts, level rows. */
export function ProgramDetailSkeleton() {
  return (
    <LoadingRegion label="the program" className="flex flex-col gap-5">
      <div className="flex justify-between gap-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-[34px] w-20" />
      </div>
      <div className="flex gap-7">
        {[0, 1, 2].map((fact) => (
          <div key={fact} className="space-y-1.5">
            <SkeletonText className="h-3 w-12" />
            <SkeletonText className="h-4 w-20" />
          </div>
        ))}
      </div>
      <div className="divide-y divide-border">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center gap-6 py-3">
            <SkeletonText className="w-32" />
            <SkeletonText className="w-64" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
