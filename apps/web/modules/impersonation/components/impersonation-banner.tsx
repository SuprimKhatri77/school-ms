"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { postApiV1ImpersonationStop } from "@repo/api-client";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { toastApiError } from "@/lib/api/errors";

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

/**
 * Shown on every page while someone views the app as another user. Changes
 * are off (the API refuses them); Stop hands the browser back to the
 * impersonator's own session.
 */
export function ImpersonationBanner({
  userName,
  impersonatorName,
  expiresAt,
}: {
  userName: string;
  impersonatorName: string;
  expiresAt: number;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [stopping, setStopping] = useState(false);

  async function stop() {
    setStopping(true);
    try {
      await postApiV1ImpersonationStop({
        client: apiClient,
        throwOnError: true,
      });
      // The access cookie is gone, so the proxy refreshes into the
      // impersonator's own session on the way to the admin area. Cached data
      // was the viewed user's, so drop it.
      queryClient.clear();
      router.replace("/admin");
      router.refresh();
    } catch (error) {
      toastApiError(error, "Couldn't stop viewing as this user");
      setStopping(false);
    }
  }

  return (
    <div
      role="status"
      className="bg-foreground text-background"
      aria-label="Viewing as another user"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-2 text-sm">
        <p>
          <span className="font-medium">Viewing as {userName}</span>
          <span className="opacity-70">
            {" "}
            · read-only · started by {impersonatorName} · ends at{" "}
            <time
              dateTime={new Date(expiresAt).toISOString()}
              suppressHydrationWarning
            >
              {timeFormat.format(expiresAt)}
            </time>
          </span>
        </p>
        <Button
          size="sm"
          variant="secondary"
          disabled={stopping}
          onClick={stop}
        >
          {stopping ? "Stopping…" : "Stop viewing"}
        </Button>
      </div>
    </div>
  );
}
