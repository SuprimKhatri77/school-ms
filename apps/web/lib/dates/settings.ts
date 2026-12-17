import { getApiV1Institution } from "@repo/api-client/server";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";
import {
  DEFAULT_DATE_SETTINGS,
  type DateSettings,
  toDateSettings,
} from "./dates";

/**
 * The institution's calendar and time zone, read once per request. Until the
 * institution is set up, or when the API can't be reached, the defaults
 * (Bikram Sambat, Asia/Kathmandu) apply.
 */
export const getDateSettings = cache(async (): Promise<DateSettings> => {
  try {
    const client = await createServerApiClient();
    const { data } = await getApiV1Institution({
      client,
      cache: "no-store",
      signal: AbortSignal.timeout(3_000),
    });
    if (!data?.data) return DEFAULT_DATE_SETTINGS;
    return toDateSettings(data.data);
  } catch {
    return DEFAULT_DATE_SETTINGS;
  }
});
