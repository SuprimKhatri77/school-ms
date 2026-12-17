"use client";

import { HoldButton } from "@/components/ui/hold-button";
import { useLogoutAll } from "../hooks/mutations/use-logout-all";

/** Ends every session. Held to confirm, since it also logs out this browser. */
export function LogoutAllDevices() {
  const logoutAll = useLogoutAll();

  return (
    <section className="space-y-4 border border-border bg-card p-6">
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold">Sessions</h2>
        <p className="max-w-prose text-[15px] leading-relaxed text-muted-foreground">
          Lost a device, or signed in somewhere you shouldn&apos;t stay signed
          in? Log out everywhere, including this browser.
        </p>
      </div>
      <HoldButton
        pending={logoutAll.isPending}
        onConfirm={() => logoutAll.mutate()}
      >
        Hold to log out all devices
      </HoldButton>
    </section>
  );
}
