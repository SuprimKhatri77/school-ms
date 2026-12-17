import {
  getApiV1AdminSections,
  getApiV1AdminSectionsById,
  getApiV1AdminSectionsByIdEnrollments,
  getApiV1AdminUsers,
} from "@repo/api-client/server";
import type {
  AdminUser,
  Enrollment,
  PaginationMeta,
  Section,
  SectionDetail,
} from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";
import { ApiRequestError, apiData, apiDataOrNull } from "@/lib/api/server-data";

export const SECTIONS_PER_PAGE = 50;

const requestError = (
  response: Response | undefined,
  error: unknown,
): ApiRequestError =>
  new ApiRequestError(
    response?.status,
    (error as { code?: string } | undefined)?.code,
  );

/**
 * One page of a year's sections, optionally of one program, ordered by
 * program, level, term and name.
 */
export const getSectionsPage = cache(
  async (
    yearId: string,
    programId: string | undefined,
    page: number,
  ): Promise<{ sections: Section[]; meta: PaginationMeta }> => {
    const client = await createServerApiClient();
    const { data, error, response } = await getApiV1AdminSections({
      client,
      cache: "no-store",
      query: {
        academic_year_id: yearId,
        program_id: programId,
        page,
        limit: SECTIONS_PER_PAGE,
      },
    });
    if (error || !data?.data || !data.meta) throw requestError(response, error);
    return { sections: data.data as Section[], meta: data.meta };
  },
);

/** A section with its courses and their teachers, or null if there's none. */
export const getSection = cache(
  async (id: string): Promise<SectionDetail | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1AdminSectionsById({ client, cache: "no-store", path: { id } }),
    )) as SectionDetail | null;
  },
);

/** A section's students, active ones first, by roll number then name. */
export const getSectionEnrollments = cache(
  async (id: string): Promise<Enrollment[]> => {
    const client = await createServerApiClient();
    return (await apiData(
      getApiV1AdminSectionsByIdEnrollments({
        client,
        cache: "no-store",
        path: { id },
      }),
    )) as Enrollment[];
  },
);

/** Someone who can be picked as a teacher: a user with the teacher role. */
export type TeacherOption = Pick<AdminUser, "id" | "name" | "email">;

/**
 * Every teacher, for the class-teacher and course-teacher pickers. The API
 * pages at 100, so this follows the pages; the cap stops a runaway loop.
 * Only the fields a picker shows are kept.
 */
export const getAllTeachers = cache(async (): Promise<TeacherOption[]> => {
  const client = await createServerApiClient();
  const teachers: TeacherOption[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error, response } = await getApiV1AdminUsers({
      client,
      cache: "no-store",
      query: { role: "teacher", page, limit: 100 },
    });
    if (error || !data?.data || !data.meta) throw requestError(response, error);
    for (const user of data.data as AdminUser[]) {
      teachers.push({ id: user.id, name: user.name, email: user.email });
    }
    if (page >= data.meta.total_pages) break;
  }
  return teachers.sort((a, b) => a.name.localeCompare(b.name));
});
