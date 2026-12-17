"use client";

import { EyeIcon } from "@phosphor-icons/react";
import { postApiV1AdminImpersonations } from "@repo/api-client";
import {
  StartImpersonationBodySchema,
  type AdminUserDetail,
} from "@repo/types";
import { useState } from "react";
import { FormAlert } from "@/components/form/form-alert";
import { TextAreaField } from "@/components/form/text-area-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { apiClient } from "@/lib/api/client";
import { homePathForRoles } from "@/lib/auth/routes";
import { useApiForm } from "@/lib/forms/use-api-action";

/** Asks for a reason, then opens the app as this user, read-only. */
export function ViewAsButton({
  user,
  firstName,
}: {
  user: AdminUserDetail;
  firstName: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const form = useApiForm(
    StartImpersonationBodySchema,
    async (body) => {
      const { data } = await postApiV1AdminImpersonations({
        client: apiClient,
        body,
        throwOnError: true,
      });
      return data.message;
    },
    {
      // The response set the impersonation cookie. Requesting this admin page
      // again as this user would make the proxy refresh the session, and that
      // ends the impersonation. So no refresh: a full page load to their home,
      // which also drops everything cached as the admin.
      refresh: false,
      onDone: () => {
        window.location.assign(homePathForRoles(user.roles));
      },
    },
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setReason("");
          form.reset();
        }
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline">
            <EyeIcon aria-hidden />
            View as {firstName}
          </Button>
        }
      />
      <DialogContent
        title={`View as ${user.name}`}
        description="You'll see the app as they do, read-only, for up to 15 minutes. Your reason is kept with the record."
        className="max-w-md"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit({ user_id: user.id, reason: reason.trim() });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError}</FormAlert>
            <TextAreaField
              id="view-as-reason"
              label="Reason"
              description="Such as the problem they reported."
              value={reason}
              onChange={(value) => {
                setReason(value);
                form.clearFieldError("reason");
              }}
              error={form.fieldErrors.reason}
              maxLength={500}
              disabled={form.pending}
            />
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <DialogClose
                render={<Button variant="outline" disabled={form.pending} />}
              >
                Cancel
              </DialogClose>
              <Button type="submit" pending={form.pending}>
                Start viewing
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
