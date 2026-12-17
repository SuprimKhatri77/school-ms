import { WarningCircleIcon } from "@phosphor-icons/react/ssr";

/**
 * Why the API turned a form down when it isn't one field's fault, such as
 * dates that overlap another year. Read out as soon as it appears.
 */
export function FormAlert({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
    >
      <WarningCircleIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>{children}</p>
    </div>
  );
}
