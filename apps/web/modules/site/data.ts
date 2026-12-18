import { getApiV1AdmissionRounds } from "@repo/api-client/server";
import type { PublicAdmissionRound } from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";

/**
 * The rounds visitors can see: published and not yet closed. Empty when the
 * API can't be reached, so the page around it still renders. Read once per
 * request: the header and the page may both ask.
 */
export const getPublicRounds = cache(async function getPublicRounds(): Promise<
  PublicAdmissionRound[]
> {
  try {
    const client = await createServerApiClient();
    const { data, error } = await getApiV1AdmissionRounds({
      client,
      cache: "no-store",
      signal: AbortSignal.timeout(3_000),
    });
    if (error || !data?.data) {
      console.error("Couldn't load the admission rounds", error);
      return [];
    }
    return data.data as PublicAdmissionRound[];
  } catch (error) {
    console.error("Couldn't load the admission rounds", error);
    return [];
  }
});
