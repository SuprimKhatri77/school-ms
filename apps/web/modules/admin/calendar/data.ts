import {
  getApiV1AdminAcademicYears,
  getApiV1AdminAcademicYearsById,
} from "@repo/api-client/server";
import type { AcademicYearDetail, AcademicYearListItem } from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";
import { apiData, apiDataOrNull } from "@/lib/api/server-data";

/** Every academic year with its number of terms, the latest first. */
export const getAcademicYears = cache(
  async (): Promise<AcademicYearListItem[]> => {
    const client = await createServerApiClient();
    return (await apiData(
      getApiV1AdminAcademicYears({ client, cache: "no-store" }),
    )) as AcademicYearListItem[];
  },
);

/** One year with its terms in order, or null if there's no such year. */
export const getAcademicYear = cache(
  async (id: string): Promise<AcademicYearDetail | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1AdminAcademicYearsById({
        client,
        cache: "no-store",
        path: { id },
      }),
    )) as AcademicYearDetail | null;
  },
);
