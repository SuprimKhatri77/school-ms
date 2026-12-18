"use client";

import { XIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { STRIP_COOKIE } from "../strip";

/** Hides the announcement strip for this message, for a year. */
export function NoticeStripClose({ stripKey }: { stripKey: string }) {
  const router = useRouter();
  function dismiss() {
    document.cookie = `${STRIP_COOKIE}=${encodeURIComponent(stripKey)}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }
  return (
    <button
      type="button"
      onClick={dismiss}
      aria-label="Dismiss the announcement"
      className="-mr-1 grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-tint hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      <XIcon aria-hidden className="size-3.5" />
    </button>
  );
}
