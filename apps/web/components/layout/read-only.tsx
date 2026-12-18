"use client";

import { createContext, useContext } from "react";
import { cn } from "@/lib/utils";

/**
 * True while an admin views the app as someone else. The API refuses every
 * change then (IMPERSONATION_READ_ONLY), so write controls are disabled
 * rather than hidden: the admin still sees the screen as that person does.
 */
const ReadOnlyContext = createContext(false);

export function ReadOnlyProvider({
  readOnly,
  children,
}: {
  readOnly: boolean;
  children: React.ReactNode;
}) {
  return (
    <ReadOnlyContext.Provider value={readOnly}>
      {children}
    </ReadOnlyContext.Provider>
  );
}

export function useReadOnly(): boolean {
  return useContext(ReadOnlyContext);
}

/**
 * Disables every native control inside it (buttons, inputs, file pickers)
 * while read-only. Inside a form, give it the form's layout classes (a
 * `space-y-*` on the form would only see the fieldset).
 */
export function WriteControls({
  className = "contents",
  children,
}: {
  /** Layout for the group; without one it stays out of the layout. */
  className?: string;
  children: React.ReactNode;
}) {
  const readOnly = useReadOnly();
  return (
    <fieldset disabled={readOnly} className={cn("min-w-0", className)}>
      {children}
    </fieldset>
  );
}

/** Why a write control is off while viewing as someone, for its tooltip. */
export const READ_ONLY_REASON = "Read-only while viewing as someone else";
