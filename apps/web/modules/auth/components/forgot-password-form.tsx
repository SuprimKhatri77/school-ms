"use client";

import { useState, type SubmitEvent } from "react";
import { ForgotPasswordBodySchema } from "@repo/types";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { toFieldErrors } from "@/lib/forms/form-errors";
import { AuthCard, AuthCardForm, AuthCardLink, AuthHeading } from "./auth-card";
import { AuthSubmit, WellField } from "./auth-fields";
import { useForgotPassword } from "../hooks/mutations/use-forgot-password";

export function ForgotPasswordForm() {
  const forgotPassword = useForgotPassword();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string>();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = ForgotPasswordBodySchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(toFieldErrors(parsed.error.issues).email);
      return;
    }

    setEmailError(undefined);
    forgotPassword.mutate(parsed.data);
  }

  if (forgotPassword.isSuccess) {
    return (
      <AuthCard>
        <AuthHeading title="Check your email">
          If {email} has an account, we&apos;ve sent a link to reset the
          password. It expires in 1 hour.
        </AuthHeading>
        <AuthCardLink href="/auth/login">Back to sign in</AuthCardLink>
      </AuthCard>
    );
  }

  return (
    <AuthCardForm onSubmit={handleSubmit}>
      <AuthHeading title="Reset your password">
        Enter the email you signed up with and we will send a link to set a new
        one.
      </AuthHeading>

      <WellField
        id="email"
        label="Email"
        type="email"
        icon={EnvelopeSimpleIcon}
        autoComplete="email"
        placeholder="name@example.com"
        value={email}
        onChange={setEmail}
        error={emailError}
      />

      <AuthSubmit disabled={forgotPassword.isPending}>
        {forgotPassword.isPending ? "Sending…" : "Send reset link"}
      </AuthSubmit>

      <AuthCardLink href="/auth/login">Back to sign in</AuthCardLink>
    </AuthCardForm>
  );
}
