import {
  getApiV1AdminAdmissionRounds,
  getApiV1AdminAdmissionRoundsById,
} from "@repo/api-client/server";
import type {
  AdmissionRound,
  AdmissionRoundDetail,
  PaginationMeta,
} from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";
import { ApiRequestError, apiDataOrNull } from "@/lib/api/server-data";

export const ROUNDS_PER_PAGE = 50;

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
