"use client";

import { useEffect, useRef } from "react";
import { getApiError } from "@/lib/api/errors";
import { AuthCard, AuthCardLink, AuthHeading } from "./auth-card";
import { AuthSubmit } from "./auth-fields";
import { ResendVerification } from "./resend-verification";
import { useVerifyEmail } from "../hooks/mutations/use-verify-email";
import { useFragmentToken } from "../hooks/use-fragment-token";

function InvalidLink() {
  return (
    <AuthCard>
      <AuthHeading title="This link doesn't work">
        It may have expired, already been used, or been replaced by a newer
        link. Enter your email to get a new one.
      </AuthHeading>
      <ResendVerification />
    </AuthCard>
  );
}

/**
 * Verifies the token in the URL fragment as soon as the page opens. Email
 * scanners that open links don't run JavaScript, so they can't use it up.
 * Reads window.location, so it's loaded without server rendering.
 */
export function VerifyEmailStatus() {
  const verify = useVerifyEmail();
  const token = useFragmentToken();
  // Development runs effects twice, and a token only works once.
  const sent = useRef(false);

  useEffect(() => {
    if (token && !sent.current) {
      sent.current = true;
      verify.mutate({ token });
    }
  }, [token, verify]);

  if (!token) {
    return <InvalidLink />;
  }

  if (verify.isError) {
    if (getApiError(verify.error)?.code === "INVALID_VERIFICATION_TOKEN") {
      return <InvalidLink />;
    }
    return (
      <AuthCard>
        <AuthHeading title="Something went wrong">
          We couldn&apos;t verify your email just now. Your link still works.
        </AuthHeading>
        <AuthSubmit
          type="button"
          onClick={() => verify.mutate({ token })}
          disabled={verify.isPending}
        >
          Try again
        </AuthSubmit>
      </AuthCard>
    );
  }

  if (verify.isSuccess) {
    return (
      <AuthCard>
        <AuthHeading title="Email verified">
          Your account is ready. Sign in to continue.
        </AuthHeading>
        <AuthCardLink href="/auth/login">Sign in</AuthCardLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard role="status">
      <AuthHeading title="Verifying your email…" />
    </AuthCard>
  );
}
