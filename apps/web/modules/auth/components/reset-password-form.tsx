"use client";

import { useState, type SubmitEvent } from "react";
import { ResetPasswordBodySchema } from "@repo/types";
import { LockSimpleIcon } from "@phosphor-icons/react";
import { getApiError } from "@/lib/api/errors";
import { mapFieldErrors, toFieldErrors } from "@/lib/forms/form-errors";
import { AuthCard, AuthCardForm, AuthCardLink, AuthHeading } from "./auth-card";
import { AuthSubmit, WellField } from "./auth-fields";
import { useResetPassword } from "../hooks/mutations/use-reset-password";
import { useFragmentToken } from "../hooks/use-fragment-token";

function InvalidLink() {
  return (
    <AuthCard>
      <AuthHeading title="This link doesn't work">
        It may have expired or already been used. Request a new one to reset
        your password.
      </AuthHeading>
      <AuthCardLink href="/auth/forgot-password">
        Request a new link
      </AuthCardLink>
    </AuthCard>
  );
}

/** Reads window.location, so it's loaded without server rendering. */
export function ResetPasswordForm() {
  const resetPassword = useResetPassword();
  const token = useFragmentToken();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [linkInvalid, setLinkInvalid] = useState(false);

  if (!token || linkInvalid) {
    return <InvalidLink />;
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = ResetPasswordBodySchema.safeParse({ token, password });
    if (!parsed.success) {
      setFieldErrors(toFieldErrors(parsed.error.issues));
      return;
    }
    if (password !== confirmPassword) {
      setFieldErrors({ confirmPassword: "Passwords don't match" });
      return;
    }

    setFieldErrors({});
    resetPassword.mutate(parsed.data, {
      onError: (error) => {
        const apiError = getApiError(error);
        if (apiError?.code === "INVALID_RESET_TOKEN") {
          setLinkInvalid(true);
        } else if (apiError?.errors?.length) {
          setFieldErrors(mapFieldErrors(apiError.errors));
        } else {
          setFieldErrors({
            password:
              apiError?.message ?? "Something went wrong. Please try again",
          });
        }
      },
    });
  }

  return (
    <AuthCardForm onSubmit={handleSubmit}>
      <AuthHeading title="Set a new password">
        You&apos;ll be logged out on all devices, then you can sign in with your
        new password.
      </AuthHeading>

      <WellField
        id="password"
        label="New password"
        type="password"
        icon={LockSimpleIcon}
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={setPassword}
        error={fieldErrors.password}
      />

      <WellField
        id="confirmPassword"
        label="Confirm new password"
        type="password"
        icon={LockSimpleIcon}
        autoComplete="new-password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        error={fieldErrors.confirmPassword}
      />

      <AuthSubmit disabled={resetPassword.isPending}>
        {resetPassword.isPending ? "Saving…" : "Reset password"}
      </AuthSubmit>
    </AuthCardForm>
  );
}
