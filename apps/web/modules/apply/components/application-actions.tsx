"use client";

import {
  deleteApiV1ApplicationsById,
  postApiV1AdmissionRoundsByIdApplications,
  postApiV1ApplicationsByIdWithdraw,
} from "@repo/api-client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { useReadOnly } from "@/components/layout/read-only";
import { Button } from "@/components/ui/button";
import { HoldButton } from "@/components/ui/hold-button";
import { apiClient } from "@/lib/api/client";
import { getApiError } from "@/lib/api/errors";
import { useApiAction } from "@/lib/forms/use-api-action";

/** Shown when the API didn't say what went wrong, such as when it's offline. */
const UNREACHABLE =
  "Couldn't reach the server. Check your connection and try again.";

/**
 * Starts an application to a round, or opens the one already started, and
 * goes to it.
 */
export function StartApplicationButton({
  roundId,
  title,
}: {
  roundId: string;
  title: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function start() {
    startTransition(async () => {
      try {
        const { data } = await postApiV1AdmissionRoundsByIdApplications({
          client: apiClient,
          path: { id: roundId },
          throwOnError: true,
        });
        const id = data.data?.id;
        if (!id) throw new Error("No application in the answer");
        // After an await, the move needs its own transition to keep the
        // button pending until the new page is in.
        startTransition(() => router.push(`/apply/${id}`));
      } catch (error) {
        toast.error(getApiError(error)?.message ?? UNREACHABLE);
      }
    });
  }

  const readOnly = useReadOnly();
  return (
    <Button
      variant="outline"
      size="sm"
      pending={pending}
      disabled={readOnly}
      onClick={start}
    >
      Start application
      <span className="sr-only"> to {title}</span>
    </Button>
  );
}

/** Deletes a draft, then goes back to the list. */
export function DeleteDraftButton({ id }: { id: string }) {
  const action = useApiAction();
  const readOnly = useReadOnly();
  return (
    <HoldButton
      size="sm"
      variant="destructive"
      confirmText="Press again to delete"
      disabled={readOnly}
      pending={action.pending}
      pendingText="Deleting the draft…"
      onConfirm={() =>
        action.run(
          async () => {
            const { data } = await deleteApiV1ApplicationsById({
              client: apiClient,
              path: { id },
              throwOnError: true,
            });
            return data.message;
          },
          { redirectTo: "/apply" },
        )
      }
    >
      Hold to delete draft
    </HoldButton>
  );
}

/** Withdraws an application that is waiting for a decision. */
export function WithdrawButton({ id }: { id: string }) {
  const action = useApiAction();
  const readOnly = useReadOnly();
  return (
    <HoldButton
      size="sm"
      variant="destructive"
      confirmText="Press again to withdraw"
      disabled={readOnly}
      pending={action.pending}
      pendingText="Withdrawing the application…"
      onConfirm={() =>
        action.run(async () => {
          const { data } = await postApiV1ApplicationsByIdWithdraw({
            client: apiClient,
            path: { id },
            throwOnError: true,
          });
          return data.message;
        })
      }
    >
      Hold to withdraw
    </HoldButton>
  );
}
