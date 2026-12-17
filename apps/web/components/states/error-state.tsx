"use client";

import { WarningCircleIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A section or page that failed to load: what failed, that it isn't the
 * user's doing, and a way to try again. Retry re-renders the page on the
 * server (router.refresh), or calls onRetry, such as an error boundary's
 * reset or a query's refetch.
 */
export function ErrorState({
  title = "This didn't load",
  children = "Something went wrong on our side. Your work is safe; try again in a moment.",
  onRetry,
  className,
}: {
  title?: string;
  children?: React.ReactNode;
  onRetry?: () => void | Promise<unknown>;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function retry() {
    startTransition(async () => {
      if (onRetry) {
        await onRetry();
      } else {
        router.refresh();
      }
    });
  }

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-3 rounded-lg border border-bad/25 bg-bad-bg px-5 py-5",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <WarningCircleIcon
          aria-hidden
          className="mt-0.5 size-4 shrink-0 text-bad"
        />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="max-w-prose text-[13px] leading-relaxed text-muted-foreground">
            {children}
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        pending={pending}
        onClick={retry}
        className="ml-7"
      >
        Try again
      </Button>
    </div>
  );
}
