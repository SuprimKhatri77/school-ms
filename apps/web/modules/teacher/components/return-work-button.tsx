"use client";

import { postApiV1TeacherAssignmentsByIdReturn } from "@repo/api-client";
import { useReadOnly } from "@/components/layout/read-only";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { useApiAction } from "@/lib/forms/use-api-action";

/** Returns all the graded work at once; the students are emailed. */
export function ReturnAllWorkButton({
  assignmentId,
  count,
}: {
  assignmentId: string;
  count: number;
}) {
  const action = useApiAction();
  const readOnly = useReadOnly();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      pending={action.pending}
      disabled={readOnly}
      onClick={() =>
        action.run(async () => {
          const { data } = await postApiV1TeacherAssignmentsByIdReturn({
            client: apiClient,
            path: { id: assignmentId },
            // Every graded student: no student_ids.
            body: {},
            throwOnError: true,
          });
          return data.message;
        })
      }
    >
      Return graded work ({count})
    </Button>
  );
}
