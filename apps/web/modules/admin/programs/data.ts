import {
  getApiV1AdminPrograms,
  getApiV1AdminProgramsById,
} from "@repo/api-client/server";
import type { ProgramDetail, ProgramListItem } from "@repo/types";
import { cache } from "react";
import { createServerApiClient } from "@/lib/api/server-client";
import { apiData, apiDataOrNull } from "@/lib/api/server-data";

/** Every program with its number of levels. */
export const getPrograms = cache(async (): Promise<ProgramListItem[]> => {
  const client = await createServerApiClient();
  return (await apiData(
    getApiV1AdminPrograms({ client, cache: "no-store" }),
  )) as ProgramListItem[];
});

/** One program with its levels in order and each level's curriculum. */
export const getProgram = cache(
  async (id: string): Promise<ProgramDetail | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1AdminProgramsById({ client, cache: "no-store", path: { id } }),
    )) as ProgramDetail | null;
  },
);
