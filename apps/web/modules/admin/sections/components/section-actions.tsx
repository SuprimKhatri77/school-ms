"use client";

import { PencilSimpleIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { deleteApiV1AdminSectionsById } from "@repo/api-client";
import type { ProgramListItem, Section } from "@repo/types";
import { Button } from "@/components/ui/button";
import { HoldButton } from "@/components/ui/hold-button";
import { apiClient } from "@/lib/api/client";
import { useApiAction } from "@/lib/forms/use-api-action";
import type { TeacherOption } from "../data";
import { SectionDialog } from "./section-dialog";

/** "Add section": the new section's page opens, to add its students. */
export function AddSectionButton({
  year,
  terms,
  programs,
  teachers,
  variant = "default",
}: {
  year: { id: string; name: string };
  terms: { id: string; name: string }[];
  programs: ProgramListItem[];
  teachers: TeacherOption[];
  variant?: "default" | "outline";
}) {
  return (
    <SectionDialog
      mode="create"
      year={year}
      terms={terms}
      programs={programs}
      teachers={teachers}
      trigger={
        <Button variant={variant}>
          <PlusIcon weight="bold" />
          Add section
        </Button>
      }
    />
  );
}

export function EditSectionButton({
  section,
  teachers,
}: {
  section: Section;
  teachers: TeacherOption[];
}) {
  return (
    <SectionDialog
      mode="edit"
      section={section}
      teachers={teachers}
      trigger={
        <Button variant="ghost" size="action">
          <PencilSimpleIcon aria-hidden />
          <span className="sr-only">Edit section</span>
        </Button>
      }
    />
  );
}

/** Deletes the section; the API refuses while it has any enrollment. */
export function DeleteSectionButton({ section }: { section: Section }) {
  const action = useApiAction();
  const name = `${section.level.name} ${section.name}`;
  return (
    <HoldButton
      size="action"
      variant="ghost"
      className="text-bad hover:bg-bad-bg hover:text-bad"
      confirmText={`Press again to delete ${name}`}
      armedLabel={<span className="text-[12.5px]">Delete?</span>}
      pending={action.pending}
      pendingText={`Deleting ${name}…`}
      onConfirm={() =>
        action.run(
          async () => {
            const { data } = await deleteApiV1AdminSectionsById({
              client: apiClient,
              path: { id: section.id },
              throwOnError: true,
            });
            return data.message;
          },
          { redirectTo: `/admin/sections?year=${section.academic_year.id}` },
        )
      }
    >
      <TrashIcon aria-hidden />
      <span className="sr-only">Delete {name}</span>
    </HoldButton>
  );
}
