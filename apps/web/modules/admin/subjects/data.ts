import { getApiV1AdminSubjects } from "@repo/api-client/server";
import type { PaginationMeta, Subject } from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";
import { ApiRequestError } from "@/lib/api/server-data";

/** Which subjects a list shows: the active ones (default), retired ones or all. */
export type SubjectStatusFilter = "active" | "inactive" | "all";

export const SUBJECTS_PER_PAGE = 25;

/** One page of subjects, filtered by a search and status, with its paging. */
export const getSubjectsPage = cache(
  async (
    q: string,
    status: SubjectStatusFilter,
    page: number,
  ): Promise<{ subjects: Subject[]; meta: PaginationMeta }> => {
    const client = await createServerApiClient();
    const { data, error, response } = await getApiV1AdminSubjects({
      client,
      cache: "no-store",
      query: {
        q: q || undefined,
        is_active:
          status === "all" ? undefined : status === "active" ? "true" : "false",
        page,
        limit: SUBJECTS_PER_PAGE,
      },
    });
    if (error || !data?.data || !data.meta) {
      throw new ApiRequestError(
        response?.status,
        (error as { code?: string } | undefined)?.code,
      );
    }
    return { subjects: data.data as Subject[], meta: data.meta };
  },
);

/**
 * Every active subject, for picking a level's curriculum. The API pages at
 * 100, so this follows the pages (a school has far fewer subjects than that;
 * the cap stops a runaway loop).
 */
export const getAllActiveSubjects = cache(async (): Promise<Subject[]> => {
  const client = await createServerApiClient();
  const subjects: Subject[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error, response } = await getApiV1AdminSubjects({
      client,
      cache: "no-store",
      query: { is_active: "true", page, limit: 100 },
    });
    if (error || !data?.data || !data.meta) {
      throw new ApiRequestError(
        response?.status,
        (error as { code?: string } | undefined)?.code,
      );
    }
    subjects.push(...(data.data as Subject[]));
    if (page >= data.meta.total_pages) break;
  }
  return subjects;
});
