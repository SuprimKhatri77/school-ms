import {
  getApiV1AdminAdmissionRounds,
  getApiV1AdminAdmissionRoundsById,
  getApiV1AdminApplications,
  getApiV1AdminApplicationsById,
  getApiV1AdminSections,
} from "@repo/api-client/server";
import type {
  AdmissionRound,
  AdmissionRoundDetail,
  PaginationMeta,
  Section,
  StaffApplicationDetail,
  StaffApplicationStatus,
  StaffApplicationSummary,
} from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";
import { ApiRequestError, apiDataOrNull } from "@/lib/api/server-data";

export const ROUNDS_PER_PAGE = 50;
export const APPLICATIONS_PER_PAGE = 50;

const requestError = (
  response: Response | undefined,
  error: unknown,
): ApiRequestError =>
  new ApiRequestError(
    response?.status,
    (error as { code?: string } | undefined)?.code,
  );

/** One page of rounds, newest first, optionally of one academic year. */
export const getRoundsPage = cache(
  async (
    yearId: string | undefined,
    page: number,
  ): Promise<{ rounds: AdmissionRound[]; meta: PaginationMeta }> => {
    const client = await createServerApiClient();
    const { data, error, response } = await getApiV1AdminAdmissionRounds({
      client,
      cache: "no-store",
      query: { year_id: yearId, page, limit: ROUNDS_PER_PAGE },
    });
    if (error || !data?.data || !data.meta) throw requestError(response, error);
    return { rounds: data.data as AdmissionRound[], meta: data.meta };
  },
);

/** A round with its form and application counts, or null if there's none. */
export const getRound = cache(
  async (id: string): Promise<AdmissionRoundDetail | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1AdminAdmissionRoundsById({
        client,
        cache: "no-store",
        path: { id },
      }),
    )) as AdmissionRoundDetail | null;
  },
);

/**
 * One page of submitted applications (never drafts), oldest first,
 * optionally of one round and one status.
 */
export const getApplicationsPage = cache(
  async (
    roundId: string | undefined,
    status: StaffApplicationStatus | undefined,
    page: number,
  ): Promise<{
    applications: StaffApplicationSummary[];
    meta: PaginationMeta;
  }> => {
    const client = await createServerApiClient();
    const { data, error, response } = await getApiV1AdminApplications({
      client,
      cache: "no-store",
      query: {
        round_id: roundId,
        status,
        page,
        limit: APPLICATIONS_PER_PAGE,
      },
    });
    if (error || !data?.data || !data.meta) throw requestError(response, error);
    return {
      applications: data.data as StaffApplicationSummary[],
      meta: data.meta,
    };
  },
);

/** A submitted application with its history, or null if there's none. */
export const getStaffApplication = cache(
  async (id: string): Promise<StaffApplicationDetail | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1AdminApplicationsById({
        client,
        cache: "no-store",
        path: { id },
      }),
    )) as StaffApplicationDetail | null;
  },
);

/**
 * The sections an application to a round can be accepted into: those of the
 * round's level and year, and of its term when it has one.
 */
export const getRoundSections = cache(
  async (
    levelId: string,
    yearId: string,
    termId: string | null,
  ): Promise<Section[]> => {
    const client = await createServerApiClient();
    const { data, error, response } = await getApiV1AdminSections({
      client,
      cache: "no-store",
      query: {
        program_level_id: levelId,
        academic_year_id: yearId,
        academic_term_id: termId ?? undefined,
        limit: 100,
      },
    });
    if (error || !data?.data) throw requestError(response, error);
    return data.data as Section[];
  },
);
