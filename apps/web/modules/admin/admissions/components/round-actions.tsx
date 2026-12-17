"use client";

import { PencilSimpleIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import {
  deleteApiV1AdminAdmissionRoundsById,
  postApiV1AdminAdmissionRoundsByIdPublish,
  postApiV1AdminAdmissionRoundsByIdUnpublish,
} from "@repo/api-client";
import type {
  AcademicYearListItem,
  AdmissionRoundDetail,
  ProgramListItem,
} from "@repo/types";
import { Button } from "@/components/ui/button";
import { HoldButton } from "@/components/ui/hold-button";
import { Hint } from "@/components/ui/hint";
import { apiClient } from "@/lib/api/client";
import { useApiAction } from "@/lib/forms/use-api-action";
import { RoundDialog } from "./round-dialog";

type Pickers = {
  programs: ProgramListItem[];
  years: AcademicYearListItem[];
};

/** "New round": the new round's page opens, to write its form. */
export function NewRoundButton({
  programs,
  years,
  variant = "default",
}: Pickers & { variant?: "default" | "outline" }) {
  return (
    <RoundDialog
      mode="create"
      programs={programs}
      years={years}
      trigger={
        <Button variant={variant}>
          <PlusIcon weight="bold" />
          New round
        </Button>
      }
    />
  );
}

export function EditRoundButton({
  round,
  programs,
  years,
}: Pickers & { round: AdmissionRoundDetail }) {
  return (
    <RoundDialog
      mode="edit"
      round={round}
      programs={programs}
      years={years}
      trigger={
        <Button variant="ghost" size="action">
          <PencilSimpleIcon aria-hidden />
          <span className="sr-only">Edit round</span>
        </Button>
      }
    />
  );
}

/**
 * Publishes a draft so visitors see it, or takes a published round back to
 * draft. The API refuses to unpublish once anyone has applied.
 */
export function PublishButton({ round }: { round: AdmissionRoundDetail }) {
  const action = useApiAction();
  const published = round.published_at !== null;
  const blocked = published && round.has_applications;

  const button = (
    <Button
      variant={published ? "outline" : "default"}
      pending={action.pending}
      disabled={blocked}
      onClick={() =>
        action.run(async () => {
          const call = published
            ? postApiV1AdminAdmissionRoundsByIdUnpublish
            : postApiV1AdminAdmissionRoundsByIdPublish;
          const { data } = await call({
            client: apiClient,
            path: { id: round.id },
            throwOnError: true,
          });
          return data.message;
        })
      }
    >
      {published ? "Unpublish" : "Publish"}
    </Button>
  );

  return blocked ? (
    <Hint label="People have applied, so it can't be unpublished.">
      {button}
    </Hint>
  ) : (
    button
  );
}

/** Deletes the round; the API refuses once anyone has applied. */
export function DeleteRoundButton({ round }: { round: AdmissionRoundDetail }) {
  const action = useApiAction();
  const blocked = round.has_applications;
  const button = (
    <HoldButton
      size="action"
      variant="ghost"
      className="text-bad hover:bg-bad-bg hover:text-bad"
      confirmText={`Press again to delete ${round.title}`}
      armedLabel={<span className="text-[12.5px]">Delete?</span>}
      disabled={blocked}
      pending={action.pending}
      pendingText={`Deleting ${round.title}…`}
      onConfirm={() =>
        action.run(
          async () => {
            const { data } = await deleteApiV1AdminAdmissionRoundsById({
              client: apiClient,
              path: { id: round.id },
              throwOnError: true,
            });
            return data.message;
          },
          { redirectTo: "/admin/admissions" },
        )
      }
    >
      <TrashIcon aria-hidden />
      <span className="sr-only">Delete {round.title}</span>
    </HoldButton>
  );
  return (
    <Hint
      label={
        blocked
          ? "People have applied, so it can't be deleted."
          : "Delete round: hold, or press twice"
      }
    >
      {button}
    </Hint>
  );
}
