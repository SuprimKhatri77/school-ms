"use client";

import Link from "next/link";
import type { User } from "@repo/types";
import { buttonVariants } from "@/components/ui/button";
import { homePathForRoles } from "@/lib/auth/routes";
import { useAuthStore } from "@/store/auth";
import { LogoutButton } from "./logout-button";

/**
 * The server only sees a user whose access token hasn't expired. The store also
 * covers users restored by a refresh after the page loaded.
 */
export function LandingActions({ user: serverUser }: { user: User | null }) {
  const storeUser = useAuthStore((state) => state.user);
  const user = storeUser ?? serverUser;

  if (user) {
    return (
      <>
        <Link className={buttonVariants()} href={homePathForRoles(user.roles)}>
          Go to your dashboard
        </Link>
        <LogoutButton />
      </>
    );
  }

  return (
    <>
      <Link className={buttonVariants()} href="/auth/login">
        Sign in
      </Link>
      <Link
        className={buttonVariants({ variant: "outline" })}
        href="/auth/register"
      >
        Create an account
      </Link>
    </>
  );
}
