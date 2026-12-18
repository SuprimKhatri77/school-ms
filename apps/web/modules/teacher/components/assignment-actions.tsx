"use client";

import { PencilSimpleIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import {
  deleteApiV1TeacherAssignmentsById,
  postApiV1TeacherAssignmentsByIdPublish,
  postApiV1TeacherAssignmentsByIdUnpublish,
} from "@repo/api-client";
import type { TeacherAssignment } from "@repo/types";
import { READ_ONLY_REASON, useReadOnly } from "@/components/layout/read-only";
import { Button } from "@/components/ui/button";
import { Hint } from "@/components/ui/hint";
import { HoldButton } from "@/components/ui/hold-button";
import { apiClient } from "@/lib/api/client";
import { useApiAction } from "@/lib/forms/use-api-action";
import { lockedReason } from "../rules";
import { AssignmentDialog } from "./assignment-dialog";

/** "New assignment": its page opens, to attach files and publish it. */
export function NewAssignmentButton({
  courseId,
  variant = "default",
}: {
  courseId: string;
  variant?: "default" | "outline";
}) {
  return (
    <AssignmentDialog
      mode="create"
      courseId={courseId}
      trigger={
        <Button variant={variant}>
          <PlusIcon weight="bold" />
          New assignment
        </Button>
      }
    />
  );
}

export function EditAssignmentButton({
  assignment,
}: {
  assignment: TeacherAssignment;
}) {
  return (
    <AssignmentDialog
      mode="edit"
      assignment={assignment}
      trigger={
        <Button variant="ghost" size="action">
          <PencilSimpleIcon aria-hidden />
          <span className="sr-only">Edit assignment</span>
        </Button>
      }
    />
  );
}

/**
 * Publishes a draft so students see it, or takes a published assignment back
 * to draft. The API refuses to unpublish once students have started work.
 */
export function PublishAssignmentButton({
  assignment,
}: {
  assignment: TeacherAssignment;
}) {
  const readOnly = useReadOnly();
  const action = useApiAction();
  const published = assignment.published_at !== null;
  const reason = readOnly
    ? READ_ONLY_REASON
    : published
      ? lockedReason(assignment, "unpublished")
      : null;

  const button = (
    <Button
      variant={published ? "outline" : "default"}
      pending={action.pending}
      disabled={reason !== null}
      onClick={() =>
        action.run(async () => {
          const call = published
            ? postApiV1TeacherAssignmentsByIdUnpublish
            : postApiV1TeacherAssignmentsByIdPublish;
          const { data } = await call({
            client: apiClient,
            path: { id: assignment.id },
            throwOnError: true,
          });
          return data.message;
        })
      }
    >
      {published ? "Unpublish" : "Publish"}
    </Button>
  );

  return reason ? <Hint label={reason}>{button}</Hint> : button;
}

/** Deletes the assignment; the API refuses once students have started work. */
export function DeleteAssignmentButton({
  assignment,
  courseHref,
}: {
  assignment: TeacherAssignment;
  /** Where to go once it's gone: the course's page. */
  courseHref: string;
}) {
  const readOnly = useReadOnly();
  const action = useApiAction();
  const reason = readOnly
    ? READ_ONLY_REASON
    : lockedReason(assignment, "deleted");
  const button = (
    <HoldButton
      size="action"
      variant="ghost"
      className="text-bad hover:bg-bad-bg hover:text-bad"
      confirmText={`Press again to delete ${assignment.title}`}
      armedLabel={<span className="text-[12.5px]">Delete?</span>}
      disabled={reason !== null}
      pending={action.pending}
      pendingText={`Deleting ${assignment.title}…`}
      onConfirm={() =>
        action.run(
          async () => {
            const { data } = await deleteApiV1TeacherAssignmentsById({
              client: apiClient,
              path: { id: assignment.id },
              throwOnError: true,
            });
            return data.message;
          },
          { redirectTo: courseHref },
        )
      }
    >
      <TrashIcon aria-hidden />
      <span className="sr-only">Delete {assignment.title}</span>
    </HoldButton>
  );
  return (
    <Hint label={reason ?? "Delete assignment: hold, or press twice"}>
      {button}
    </Hint>
  );
}
