import { MagnifyingGlassIcon } from "@phosphor-icons/react/ssr";
import { cn } from "@/lib/utils";

/**
 * A search box for a list page: a plain GET form, so the search lands in the
 * address (?q=) and the server renders the filtered list. Pressing Enter
 * searches; other filters on the page travel along as hidden fields. It is
 * drawn as a well pressed into the page, unlike the underlined form fields.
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
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        type="search"
        name={name}
        defaultValue={defaultValue}
        aria-label={label}
        placeholder={label}
        maxLength={100}
        className="inset-well h-[34px] w-full rounded-full border-0 pr-3 pl-9 text-sm outline-none transition-shadow duration-150 placeholder:text-muted-foreground/80 focus-visible:shadow-[var(--shadow-well),0_0_0_2px_var(--ring)] [&::-webkit-search-cancel-button]:hidden"
      />
    </form>
  );
}
