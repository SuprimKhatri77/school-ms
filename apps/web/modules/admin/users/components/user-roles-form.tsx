"use client";

import { putApiV1AdminUsersByIdRoles } from "@repo/api-client";
import {
  SetUserRolesBodySchema,
  type AdminUserDetail,
  type UserRole,
} from "@repo/types";
import { useState } from "react";
import { CheckboxField } from "@/components/form/checkbox-field";
import { FormAlert } from "@/components/form/form-alert";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { useApiForm } from "@/lib/forms/use-api-action";
import { PRIVILEGED_ROLES, ROLES } from "../rules";

const holdsAdmin = (roles: readonly UserRole[]) =>
  roles.includes("admin") || roles.includes("superadmin");

/**
 * The roles as checkboxes. Admin and superadmin are only the superadmin's to
 * give or take (the API enforces it; here they're just disabled).
 */
export function UserRolesForm({
  user,
  actorId,
  actorIsSuperadmin,
}: {
  user: AdminUserDetail;
  actorId: string;
  actorIsSuperadmin: boolean;
}) {
  const [selected, setSelected] = useState<UserRole[]>(user.roles);
  const form = useApiForm(SetUserRolesBodySchema, async (body) => {
    const { data } = await putApiV1AdminUsersByIdRoles({
      client: apiClient,
      path: { id: user.id },
      body,
      throwOnError: true,
    });
    return data.message;
  });

  const changed =
    selected.length !== user.roles.length ||
    selected.some((role) => !user.roles.includes(role));
  const leavingAdmin =
    actorId === user.id && holdsAdmin(user.roles) && !holdsAdmin(selected);

  function toggle(role: UserRole, checked: boolean) {
    setSelected((current) =>
      checked ? [...current, role] : current.filter((r) => r !== role),
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col items-start gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit({
          roles: ROLES.map((entry) => entry.role).filter((role) =>
            selected.includes(role),
          ),
        });
      }}
    >
      {form.formError ? (
        <div className="w-full">
          <FormAlert>{form.formError}</FormAlert>
        </div>
      ) : null}
      <div className="flex flex-col gap-3">
        {ROLES.map((entry) => {
          const locked =
            PRIVILEGED_ROLES.includes(entry.role) && !actorIsSuperadmin;
          return (
            <CheckboxField
              key={entry.role}
              id={`role-${entry.role}`}
              label={entry.label}
              detail={
                locked ? "Only a superadmin can change this." : entry.detail
              }
              checked={selected.includes(entry.role)}
              onChange={(checked) => toggle(entry.role, checked)}
              disabled={locked || form.pending}
            />
          );
        })}
      </div>
      {leavingAdmin ? (
        <p className="text-[13px] text-warn">
          You&apos;re removing your own admin access. You&apos;ll leave
          administration once you save.
        </p>
      ) : null}
      <Button type="submit" pending={form.pending} disabled={!changed}>
        Save roles
      </Button>
    </form>
  );
}
