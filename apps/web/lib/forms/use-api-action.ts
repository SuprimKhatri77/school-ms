"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { getApiError } from "@/lib/api/errors";
import { mapFieldErrors, toFieldErrors } from "./form-errors";

/** Shown when the API didn't say what went wrong, such as when it's offline. */
const UNREACHABLE =
  "Couldn't reach the server. Check your connection and try again.";

type Options = {
  /**
   * Runs once the page shows the change, such as closing a dialog. Without
   * it the page only reloads its data from the server.
   */
  onDone?: () => void;
  /**
   * A page to go to instead of reloading this one, such as the list after
   * deleting the record this page shows.
   */
  redirectTo?: string;
};

/**
 * Runs a change against the API, then reloads the page's data from the
 * server. `pending` stays true until the page shows the change, so a button
 * doesn't come back before the list it changed. The API's message is shown
 * as a toast, on success and on failure.
 */
export function useApiAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run(
    action: () => Promise<string>,
    { onDone, redirectTo }: Options = {},
  ) {
    startTransition(async () => {
      try {
        const message = await action();
        // After an await, updates need their own transition to keep it
        // pending until the new page is in.
        startTransition(() => {
          if (redirectTo) {
            router.replace(redirectTo);
            // A layout kept across the move (a list beside the deleted
            // record) only reloads its data on a refresh.
            router.refresh();
          } else {
            router.refresh();
          }
          onDone?.();
        });
        toast.success(message);
      } catch (error) {
        toast.error(getApiError(error)?.message ?? UNREACHABLE);
      }
    });
  }

  return { pending, run };
}

/**
 * useApiAction for a form: checks the values with the schema first, and
 * shows what's wrong by the fields instead of in a toast. A rule broken
 * across records (dates overlapping another year, say) comes back as
 * `formError`, for the top of the form.
 */
export function useApiForm<Schema extends z.ZodType>(
  schema: Schema,
  submit: (body: z.output<Schema>) => Promise<string>,
  {
    onDone,
    refresh = true,
  }: Pick<Options, "onDone"> & {
    /**
     * False when onDone leaves the page with a full load and this page must
     * not be requested again, such as after a change of who is signed in.
     */
    refresh?: boolean;
  } = {},
) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  function handleSubmit(values: unknown) {
    setFormError(null);
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setFieldErrors(toFieldErrors(parsed.error.issues));
      return;
    }
    setFieldErrors({});
    startTransition(async () => {
      try {
        const message = await submit(parsed.data);
        startTransition(() => {
          if (refresh) router.refresh();
          onDone?.();
        });
        toast.success(message);
      } catch (error) {
        const apiError = getApiError(error);
        if (apiError?.errors?.length) {
          setFieldErrors(mapFieldErrors(apiError.errors));
        } else {
          setFormError(apiError?.message ?? UNREACHABLE);
        }
      }
    });
  }

  /** Drops a field's message once it's edited. */
  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  /** Starts over, such as when a dialog with the form opens again. */
  function reset() {
    setFieldErrors({});
    setFormError(null);
  }

  return {
    pending,
    fieldErrors,
    formError,
    handleSubmit,
    clearFieldError,
    reset,
  };
}
