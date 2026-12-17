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
      className="flex items-start gap-2 rounded-md border border-bad/25 bg-bad-bg px-3 py-2 text-[13px] text-bad"
    >
      <WarningCircleIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>{children}</p>
    </div>
  );
}
