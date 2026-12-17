import { MagnifyingGlassIcon } from "@phosphor-icons/react/ssr";
import { cn } from "@/lib/utils";
import { inputClassName } from "./input-class";

/**
 * A search box for a list page: a plain GET form, so the search lands in the
 * address (?q=) and the server renders the filtered list. Pressing Enter
 * searches; other filters on the page travel along as hidden fields.
 */
export function SearchField({
  label,
  defaultValue,
  name = "q",
  keep,
  className,
}: {
  /** Read out and shown as the placeholder, such as "Search subjects". */
  label: string;
  defaultValue?: string;
  name?: string;
  /** Other query values to keep, such as a status filter. */
  keep?: Record<string, string | undefined>;
  className?: string;
}) {
  return (
    <form
      role="search"
      className={cn("relative w-full sm:max-w-xs", className)}
    >
      {Object.entries(keep ?? {}).map(([key, value]) =>
        value ? (
          <input key={key} type="hidden" name={key} value={value} />
        ) : null,
      )}
      <MagnifyingGlassIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        type="search"
        name={name}
        defaultValue={defaultValue}
        aria-label={label}
        placeholder={label}
        maxLength={100}
        className={cn(
          inputClassName,
          "pl-6 [&::-webkit-search-cancel-button]:hidden",
        )}
      />
    </form>
  );
}
