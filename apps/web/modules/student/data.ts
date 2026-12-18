import {
  getApiV1StudentAssignments,
  getApiV1StudentAssignmentsById,
} from "@repo/api-client/server";
import type { StudentAssignment, StudentAssignmentSummary } from "@repo/types";
import { cache } from "react";
import { z } from "zod";
import { createServerApiClient } from "@/lib/api/server-client";
import { apiData, apiDataOrNull } from "@/lib/api/server-data";

/** The signed-in student's assignments, every status. */
export const getStudentAssignments = cache(
  async (): Promise<StudentAssignmentSummary[]> => {
    const client = await createServerApiClient();
    return (await apiData(
      getApiV1StudentAssignments({ client, cache: "no-store" }),
    )) as StudentAssignmentSummary[];
  },
);

/**
 * An assignment with the student's work, or null if there's none (or the id
 * isn't one, which the API would answer with 400).
 */
export const getStudentAssignment = cache(
  async (id: string): Promise<StudentAssignment | null> => {
    if (!z.uuid().safeParse(id).success) return null;
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1StudentAssignmentsById({
        client,
        cache: "no-store",
        path: { id },
      }),
    )) as StudentAssignment | null;
  },
);
