import {
  getApiV1AdminAcademicYears,
  getApiV1AdminAcademicYearsById,
  getApiV1AdminInstitution,
  getApiV1AdminPrograms,
  getApiV1AdminSections,
  getApiV1AdminSubjects,
  getApiV1AdminUsers,
} from "@repo/api-client/server";
import type { AcademicYearDetail, Institution } from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";
import { apiData, apiDataOrNull, apiTotal } from "@/lib/api/server-data";

export type AdminOverview = {
  institution: Institution | null;
  currentYear: AcademicYearDetail | null;
  yearCount: number;
  programCount: number;
  /** Programs with at least one level, so sections can be made for them. */
  programsWithLevels: number;
  subjectCount: number;
  studentCount: number;
  teacherCount: number;
  /** Sections in the current year; 0 without one. */
  sectionCount: number;
};

/**
 * Everything the admin overview shows, read in parallel. Counts come from
 * the lists' totals (limit=1), so no rows are sent that aren't shown.
 */
export const getAdminOverview = cache(async (): Promise<AdminOverview> => {
  const client = await createServerApiClient();
  const options = { client, cache: "no-store" } as const;
  const countUsers = (role: "student" | "teacher") =>
    apiTotal(getApiV1AdminUsers({ ...options, query: { role, limit: 1 } }));

  const [
    institution,
    years,
    programs,
    subjectCount,
    studentCount,
    teacherCount,
  ] = await Promise.all([
    apiDataOrNull(getApiV1AdminInstitution(options)),
    apiData(getApiV1AdminAcademicYears(options)),
    apiData(getApiV1AdminPrograms(options)),
    apiTotal(getApiV1AdminSubjects({ ...options, query: { limit: 1 } })),
    countUsers("student"),
    countUsers("teacher"),
  ]);

  const current = years.find((year) => year.is_current);
  const [currentYear, sectionCount] = current
    ? await Promise.all([
        apiData(
          getApiV1AdminAcademicYearsById({
            ...options,
            path: { id: current.id },
          }),
        ),
        apiTotal(
          getApiV1AdminSections({
            ...options,
            query: { academic_year_id: current.id, limit: 1 },
          }),
        ),
      ])
    : [null, 0];

  return {
    institution: institution as Institution | null,
    currentYear: currentYear as AcademicYearDetail | null,
    yearCount: years.length,
    programCount: programs.length,
    programsWithLevels: programs.filter((program) => program.level_count > 0)
      .length,
    subjectCount,
    studentCount,
    teacherCount,
    sectionCount,
  };
});
