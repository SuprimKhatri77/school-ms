"use client";

import { putApiV1AdminUsersByIdPermissions } from "@repo/api-client";
import type { AdminUserDetail } from "@repo/types";
import { useState } from "react";
import { CheckboxField } from "@/components/form/checkbox-field";
import { apiClient } from "@/lib/api/client";
import { useApiAction } from "@/lib/forms/use-api-action";
import { canHoldImpersonate } from "../rules";

/**
 * Whether an admin may view the app as other users. Changes are sent as soon
 * as the box is ticked; only a superadmin can make them.
 */
export function UserPermission({
  user,
  actorIsSuperadmin,
}: {
  user: AdminUserDetail;
  actorIsSuperadmin: boolean;
}) {
  const saved = user.permissions.includes("impersonate");
  // What the box shows while a change is on its way; null once it has landed.
  const [pendingValue, setPendingValue] = useState<boolean | null>(null);
  const action = useApiAction();

  if (user.roles.includes("superadmin")) {
    return (
      <p className="text-sm text-muted-foreground">
        Superadmins can always view the app as other users.
      </p>
    );
  }
  if (!canHoldImpersonate(user.roles) && !saved) {
    return (
      <p className="text-sm text-muted-foreground">
        Only admins can be allowed to view as others.
      </p>
    );
  }

  function change(checked: boolean) {
    setPendingValue(checked);
    action.run(
      async () => {
        const { data } = await putApiV1AdminUsersByIdPermissions({
          client: apiClient,
          path: { id: user.id },
          body: { permissions: checked ? ["impersonate"] : [] },
          throwOnError: true,
        });
        return data.message;
      },
      { onDone: () => setPendingValue(null) },
    );
  }

  // A failed change never calls onDone, so the box falls back to what's saved
  // as soon as the action stops pending.
  const checked =
    action.pending && pendingValue !== null ? pendingValue : saved;

  return (
    <CheckboxField
      id="user-impersonate"
      label="Can view as other users"
      detail={
        actorIsSuperadmin
          ? "Read-only, up to 15 minutes at a time, with a reason they give."
          : "Only a superadmin can change this."
      }
      checked={checked}
      onChange={change}
      disabled={!actorIsSuperadmin || action.pending}
    />
  );
}
