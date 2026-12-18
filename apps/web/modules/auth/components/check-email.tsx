"use client";

import { useAuthStore } from "@/store/auth";
import { AuthCard, AuthCardLink, AuthHeading } from "./auth-card";
import { ResendVerification } from "./resend-verification";

/** Shown after registering, and when an unverified user tries to sign in. */
export function CheckEmail() {
  const email = useAuthStore((state) => state.pendingEmail);

  return (
    <AuthCard>
      <AuthHeading title="Verify your email">
        {email ? (
          <>
            We sent a link to <span className="text-foreground">{email}</span>.
          </>
        ) : (
          "We sent a link to the address you registered with."
        )}{" "}
        Open it to finish setting up your account, then sign in. It expires in
        24 hours.
      </AuthHeading>

      <div className="grid gap-3">
        <p className="text-[13.5px] font-medium">Didn&apos;t get it?</p>
        <ResendVerification email={email} />
      </div>

      <AuthCardLink href="/auth/login">Back to sign in</AuthCardLink>
    </AuthCard>
  );
}
