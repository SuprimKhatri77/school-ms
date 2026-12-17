import { CheckIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { AdminOverview } from "../data";

type Step = {
  label: string;
  detail: string;
  done: boolean;
  /** The page to do it on, once that page exists. */
  href?: string;
};

/**
 * What's left before the school can run on the app, in the order it has to
 * happen. Hidden once everything is done.
 */
export function SetupChecklist({ overview }: { overview: AdminOverview }) {
  const steps: Step[] = [
    {
      label: "School details",
      detail: "Name, calendar, time zone and currency.",
      done: overview.institution !== null,
      href: "/admin/school",
    },
    {
      label: "Current academic year",
      detail: "The year with its terms, marked as current.",
      done: overview.currentYear !== null,
      href: "/admin/calendar",
    },
    {
      label: "Programs and levels",
      detail: "What the school teaches, such as Grade 1 to 10.",
      done: overview.programsWithLevels > 0,
      href: "/admin/programs",
    },
    {
      label: "Subjects",
      detail: "The catalogue that curricula and courses draw from.",
      done: overview.subjectCount > 0,
      href: "/admin/subjects",
    },
    {
      label: "Teachers",
      detail: "Give staff the teacher role so they can be assigned.",
      done: overview.teacherCount > 0,
    },
    {
      label: "Sections",
      detail: "Classes for the current year, such as Grade 5 A.",
      href: "/admin/sections",
      done: overview.sectionCount > 0,
    },
  ];

  const left = steps.filter((step) => !step.done).length;
  if (left === 0) return null;

  return (
    <section
      aria-labelledby="setup-heading"
      className="overflow-hidden rounded-lg border border-border bg-card"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
        <h2 id="setup-heading" className="text-[15px] font-semibold">
          Set up the school
        </h2>
        <p className="text-[12.5px] font-medium text-muted-foreground tabular">
          {steps.length - left} of {steps.length} done
        </p>
      </div>
      <ol className="divide-y divide-border">
        {steps.map((step, index) => {
          const body = (
            <>
              <span
                aria-hidden
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full border text-[12.5px] font-semibold tabular",
                  step.done
                    ? "border-ok-mark bg-ok-mark text-white"
                    : "border-border-strong text-muted-foreground",
                )}
              >
                {step.done ? (
                  <CheckIcon weight="bold" className="size-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              <span className="flex min-w-0 flex-col">
                <span
                  className={cn(
                    "text-sm font-medium",
                    step.done &&
                      "text-muted-foreground line-through decoration-1",
                  )}
                >
                  {step.label}
                  <span className="sr-only">
                    {step.done ? ", done" : ", to do"}
                  </span>
                </span>
                <span className="text-[12.5px] text-muted-foreground">
                  {step.detail}
                </span>
              </span>
            </>
          );
          return (
            <li key={step.label}>
              {step.href && !step.done ? (
                <Link
                  href={step.href}
                  className="flex items-center gap-3 px-4 py-2.5 outline-none hover:bg-hover focus-visible:bg-hover sm:px-5"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
