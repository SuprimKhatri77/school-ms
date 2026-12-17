import {
  getApiV1Applications,
  getApiV1ApplicationsById,
} from "@repo/api-client/server";
import type { ApplicationDetail, ApplicationSummary } from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";
import { ApiRequestError, apiDataOrNull } from "@/lib/api/server-data";

const requestError = (
  response: Response | undefined,
  error: unknown,
): ApiRequestError =>
  new ApiRequestError(
    response?.status,
    (error as { code?: string } | undefined)?.code,
  );

/** The signed-in user's applications, newest first. */
export const getMyApplications = cache(
  async (): Promise<ApplicationSummary[]> => {
    const client = await createServerApiClient();
    const { data, error, response } = await getApiV1Applications({
      client,
      cache: "no-store",
    });
    if (error || !data?.data) throw requestError(response, error);
    return data.data as ApplicationSummary[];
  },
);

/** One of the user's applications, or null if there's none (or not theirs). */
export const getMyApplication = cache(
  async (id: string): Promise<ApplicationDetail | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1ApplicationsById({
        client,
        cache: "no-store",
        path: { id },
      }),
    )) as ApplicationDetail | null;
  },
);
