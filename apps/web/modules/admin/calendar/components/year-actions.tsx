"use client";

import {
  deleteApiV1AdminAcademicTermsById,
  deleteApiV1AdminAcademicYearsById,
  postApiV1AdminAcademicYearsByIdMakeCurrent,
} from "@repo/api-client";
import type { AcademicTerm, AcademicYear } from "@repo/types";
import { Button } from "@/components/ui/button";
import { HoldButton } from "@/components/ui/hold-button";
import { apiClient } from "@/lib/api/client";
import { useApiAction } from "@/lib/forms/use-api-action";

/** Makes the year the one the app shows by default, instead of the last. */
export function MakeCurrentButton({ year }: { year: AcademicYear }) {
  const action = useApiAction();
  return (
    <Button
      pending={action.pending}
      onClick={() =>
        action.run(async () => {
          const { data } = await postApiV1AdminAcademicYearsByIdMakeCurrent({
            client: apiClient,
            path: { id: year.id },
            throwOnError: true,
          });
          return data.message;
        })
      }
    >
      Make current
    </Button>
  );
}

/** Deletes the year and its terms; the API refuses while sections use it. */
export function DeleteYearButton({ year }: { year: AcademicYear }) {
  const action = useApiAction();
  return (
    <HoldButton
      pending={action.pending}
      pendingText={`Deleting ${year.name}…`}
      onConfirm={() =>
        action.run(
          async () => {
            const { data } = await deleteApiV1AdminAcademicYearsById({
              client: apiClient,
              path: { id: year.id },
              throwOnError: true,
            });
            return data.message;
          },
          { redirectTo: "/admin/calendar" },
        )
      }
    >
      Delete year
    </HoldButton>
  );
}

export function DeleteTermButton({ term }: { term: AcademicTerm }) {
  const action = useApiAction();
  return (
    <HoldButton
      size="sm"
      variant="ghost"
      className="text-destructive hover:text-destructive"
      pending={action.pending}
      pendingText={`Deleting ${term.name}…`}
      confirmText="Press again"
      onConfirm={() =>
        action.run(async () => {
          const { data } = await deleteApiV1AdminAcademicTermsById({
            client: apiClient,
            path: { id: term.id },
            throwOnError: true,
          });
          return data.message;
        })
      }
    >
      Delete<span className="sr-only"> {term.name}</span>
    </HoldButton>
  );
}
