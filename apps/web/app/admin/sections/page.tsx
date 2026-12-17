import { StackIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { cn } from "@/lib/utils";
import {
  getAcademicYear,
  getAcademicYears,
} from "@/modules/admin/calendar/data";
import { getPrograms } from "@/modules/admin/programs/data";
import { AddSectionButton } from "@/modules/admin/sections/components/section-actions";
import { SectionFilters } from "@/modules/admin/sections/components/section-filters";
import { getAllTeachers, getSectionsPage } from "@/modules/admin/sections/data";

export const metadata: Metadata = {
  title: "Sections",
};

function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1;
}

/** The list's address for a year, program and page; page 1 is left out. */
function href(yearId: string, programId: string | undefined, page = 1) {
  const params = new URLSearchParams({ year: yearId });
  if (programId) params.set("program", programId);
  if (page > 1) params.set("page", String(page));
  return `/admin/sections?${params}`;
}

export default async function SectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; program?: string; page?: string }>;
}) {
  await requireUser(ROLE_RULES["/admin"]);
  const params = await searchParams;

  const years = await getAcademicYears();
  if (years.length === 0) {
    return (
      <>
        <PageHeader
          title="Sections"
          description="Classes in a year, such as Grade 5 A, with their courses and students."
        />
        <EmptyState icon={<StackIcon />} title="No academic years yet">
          Add the year and its terms under{" "}
          <Link
            href="/admin/calendar"
            className="underline underline-offset-2 hover:text-foreground"
          >
            Academic calendar
          </Link>{" "}
          first.
        </EmptyState>
      </>
    );
  }

  const year =
    years.find((candidate) => candidate.id === params.year) ??
    years.find((candidate) => candidate.is_current) ??
    years[0];
  const parsedProgram = z.uuid().safeParse(params.program);
  const programId = parsedProgram.success ? parsedProgram.data : undefined;
  const page = parsePage(params.page);

  const [{ sections, meta }, programs, yearDetail, teachers] =
    await Promise.all([
      getSectionsPage(year.id, programId, page),
      getPrograms(),
      getAcademicYear(year.id),
      getAllTeachers(),
    ]);
  if (meta.total > 0 && page > meta.total_pages) {
    redirect(href(year.id, programId, meta.total_pages));
  }

  const program = programId
    ? programs.find((candidate) => candidate.id === programId)
    : undefined;
  const terms = (yearDetail?.terms ?? []).map((term) => ({
    id: term.id,
    name: term.name,
  }));
  const showTerm = sections.some((section) => section.academic_term);
  // With one program chosen, every row would repeat its name.
  const showProgram = !programId;

  const add = (variant?: "default" | "outline") => (
    <AddSectionButton
      year={{ id: year.id, name: year.name }}
      terms={terms}
      programs={programs}
      teachers={teachers}
      variant={variant}
    />
  );

  return (
    <>
      <PageHeader
        title="Sections"
        description="Classes in a year, such as Grade 5 A, with their courses and students."
        actions={add(sections.length > 0 ? "outline" : "default")}
      />
      <SectionFilters
        years={years}
        yearId={year.id}
        programs={programs}
        programId={programId}
      />

      {sections.length === 0 ? (
        <EmptyState
          icon={<StackIcon />}
          title={
            program
              ? `No sections of ${program.name} in ${year.name}`
              : `No sections in ${year.name}`
          }
          action={add()}
        >
          A section is one level of a program in this year, such as Grade 5 A.
        </EmptyState>
      ) : (
        <section aria-label="Sections" className="space-y-3">
          <div className="relative overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <caption className="sr-only">Sections in {year.name}</caption>
              <thead className="bg-tint text-left text-[12.5px] font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="h-9 px-3 font-medium">
                    Section
                  </th>
                  {showProgram ? (
                    <th scope="col" className="h-9 px-3 font-medium">
                      Program
                    </th>
                  ) : null}
                  {showTerm ? (
                    <th scope="col" className="h-9 px-3 font-medium">
                      Term
                    </th>
                  ) : null}
                  <th scope="col" className="h-9 px-3 font-medium">
                    Class teacher
                  </th>
                  <th scope="col" className="h-9 px-3 text-right font-medium">
                    Students
                  </th>
                  <th scope="col" className="h-9 px-3 text-right font-medium">
                    Courses
                  </th>
                </tr>
              </thead>
              <tbody>
                {sections.map((section) => (
                  <tr
                    key={section.id}
                    className="h-[46px] border-t border-border"
                  >
                    <th
                      scope="row"
                      className="px-3 text-left font-medium whitespace-nowrap"
                    >
                      <Link
                        href={`/admin/sections/${section.id}`}
                        className="hover:underline"
                      >
                        {section.level.name} · {section.name}
                      </Link>
                    </th>
                    {showProgram ? (
                      <td className="px-3">{section.program.name}</td>
                    ) : null}
                    {showTerm ? (
                      <td className="px-3">
                        {section.academic_term?.name ?? <None />}
                      </td>
                    ) : null}
                    <td className="px-3">
                      {section.class_teacher?.name ?? <None />}
                    </td>
                    <td className="px-3 text-right tabular-nums">
                      {section.capacity === undefined
                        ? section.student_count
                        : `${section.student_count} / ${section.capacity}`}
                    </td>
                    <td className="px-3 text-right tabular-nums">
                      {section.course_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta.total_pages > 1 ? (
            <nav
              aria-label="Pagination"
              className="flex items-center justify-between gap-3"
            >
              <p className="text-[13px] text-muted-foreground tabular-nums">
                {meta.offset + 1}–{meta.offset + sections.length} of{" "}
                {meta.total}
              </p>
              <div className="flex gap-2">
                {meta.page > 1 ? (
                  <Link
                    href={href(year.id, programId, meta.page - 1)}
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
                    href={href(year.id, programId, meta.page + 1)}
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

function None() {
  return (
    <>
      <span aria-hidden className="text-muted-foreground">
        —
      </span>
      <span className="sr-only">none</span>
    </>
  );
}
