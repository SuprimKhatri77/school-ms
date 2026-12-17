"use client";

import { PencilSimpleIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import {
  deleteApiV1AdminSubjectsById,
  postApiV1AdminSubjects,
  putApiV1AdminSubjectsById,
} from "@repo/api-client";
import type { Subject } from "@repo/types";
import { Button } from "@/components/ui/button";
import { HoldButton } from "@/components/ui/hold-button";
import { apiClient } from "@/lib/api/client";
import { useApiAction } from "@/lib/forms/use-api-action";
import { SubjectDialog } from "./subject-dialog";

/** "Add subject": a new subject starts active. */
export function AddSubjectButton({
  variant = "outline",
}: {
  variant?: "default" | "outline";
}) {
  return (
    <SubjectDialog
      title="Add a subject"
      submitLabel="Add subject"
      trigger={
        <Button variant={variant}>
          <PlusIcon weight="bold" />
          Add subject
        </Button>
      }
      onSubmit={async (body) => {
        const { data } = await postApiV1AdminSubjects({
          client: apiClient,
          body,
          throwOnError: true,
        });
        return data.message;
      }}
    />
  );
}

export function EditSubjectButton({ subject }: { subject: Subject }) {
  return (
    <SubjectDialog
      subject={subject}
      title={`Edit ${subject.name}`}
      submitLabel="Save changes"
      trigger={
        <Button
          variant="ghost"
          size="action"
          aria-label={`Edit ${subject.name}`}
        >
          <PencilSimpleIcon aria-hidden />
        </Button>
      }
      onSubmit={async (body) => {
        const { data } = await putApiV1AdminSubjectsById({
          client: apiClient,
          path: { id: subject.id },
          body,
          throwOnError: true,
        });
        return data.message;
      }}
    />
  );
}

/** Deletes the subject; the API refuses while a curriculum or course uses it. */
export function DeleteSubjectButton({ subject }: { subject: Subject }) {
  const action = useApiAction();
  return (
    <HoldButton
      size="action"
      variant="ghost"
      className="text-bad hover:bg-bad-bg hover:text-bad"
      pending={action.pending}
      pendingText={`Deleting ${subject.name}…`}
      confirmText={`Press again to delete ${subject.name}`}
      armedLabel={<span className="text-[12.5px]">Delete?</span>}
      onConfirm={() =>
        action.run(async () => {
          const { data } = await deleteApiV1AdminSubjectsById({
            client: apiClient,
            path: { id: subject.id },
            throwOnError: true,
          });
          return data.message;
        })
      }
    >
      <TrashIcon aria-hidden />
      <span className="sr-only">Delete {subject.name}</span>
    </HoldButton>
  );
}
