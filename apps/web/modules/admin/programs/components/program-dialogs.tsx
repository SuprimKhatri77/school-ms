"use client";

import { PencilSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import {
  postApiV1AdminPrograms,
  putApiV1AdminProgramsById,
} from "@repo/api-client";
import type { Program } from "@repo/types";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { ProgramDialog } from "./program-dialog";

/** "Add program": a new program starts without levels; the pane opens on it. */
export function AddProgramButton({
  variant = "default",
}: {
  variant?: "default" | "outline";
}) {
  const router = useRouter();
  return (
    <ProgramDialog
      title="Add a program"
      description="Its levels and their subjects are added next."
      submitLabel="Add program"
      trigger={
        <Button variant={variant}>
          <PlusIcon weight="bold" />
          Add program
        </Button>
      }
      onSubmit={async (body) => {
        // Levels are set on their own afterwards.
        const { data } = await postApiV1AdminPrograms({
          client: apiClient,
          body,
          throwOnError: true,
        });
        const id = data.data?.id;
        if (id) router.push(`/admin/programs/${id}`);
        return data.message;
      }}
    />
  );
}

export function EditProgramButton({ program }: { program: Program }) {
  return (
    <ProgramDialog
      program={program}
      title={`Edit ${program.name}`}
      submitLabel="Save changes"
      trigger={
        <Button
          variant="ghost"
          size="action"
          aria-label={`Edit ${program.name}`}
        >
          <PencilSimpleIcon aria-hidden />
        </Button>
      }
      onSubmit={async (body) => {
        const { data } = await putApiV1AdminProgramsById({
          client: apiClient,
          path: { id: program.id },
          body,
          throwOnError: true,
        });
        return data.message;
      }}
    />
  );
}
