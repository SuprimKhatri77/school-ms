import { getApiV1Institution } from "@repo/api-client/server";
import type { Institution } from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";

/**
 * The institution's public settings (name, calendar, time zone), read once
 * per request. Null until it's set up, and when the API can't be reached:
 * callers fall back to defaults rather than failing the page.
 */
export const getPublicInstitution = cache(
  async (): Promise<Institution | null> => {
    try {
      const client = await createServerApiClient();
      const { data } = await getApiV1Institution({
        client,
        cache: "no-store",
        signal: AbortSignal.timeout(3_000),
      });
      return (data?.data as Institution | undefined) ?? null;
    } catch {
      return null;
    }
  },
);
