"use client";

import { TrashIcon } from "@phosphor-icons/react";
import { deleteApiV1AdminProgramsById } from "@repo/api-client";
import type { Program } from "@repo/types";
import { HoldButton } from "@/components/ui/hold-button";
import { apiClient } from "@/lib/api/client";
import { useApiAction } from "@/lib/forms/use-api-action";

/** Deletes the program with its levels; the API refuses while sections use it. */
export function DeleteProgramButton({ program }: { program: Program }) {
  const action = useApiAction();
  return (
    <HoldButton
      size="action"
      variant="ghost"
      className="text-bad hover:bg-bad-bg hover:text-bad"
      confirmText={`Press again to delete ${program.name}`}
      armedLabel={<span className="text-[12.5px]">Delete?</span>}
      pending={action.pending}
      pendingText={`Deleting ${program.name}…`}
      onConfirm={() =>
        action.run(
          async () => {
            const { data } = await deleteApiV1AdminProgramsById({
              client: apiClient,
              path: { id: program.id },
              throwOnError: true,
            });
            return data.message;
          },
          { redirectTo: "/admin/programs" },
        )
      }
    >
      <TrashIcon aria-hidden />
      <span className="sr-only">Delete {program.name}</span>
    </HoldButton>
  );
}
