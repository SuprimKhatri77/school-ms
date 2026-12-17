"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ErrorState } from "./error-state";

/**
 * The body of an area's error.tsx: the shell stays, and the page's place
 * shows what failed with a retry that loads it again from the server.
 */
export function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    // The server logs the cause; the digest ties this report to that entry.
    console.error(error.digest ?? error);
  }, [error]);

  return (
    <ErrorState
      title="This page didn't load"
      // Runs inside ErrorState's transition, so its button stays pending
      // until the page is back.
      onRetry={() => {
        router.refresh();
        reset();
      }}
    >
      Something went wrong on our side, and you&apos;re still signed in. Try
      again in a moment.
      {error.digest ? (
        <span className="mt-1 block text-[13px]">
          Reference: <span className="font-mono">{error.digest}</span>
        </span>
      ) : null}
    </ErrorState>
  );
}
