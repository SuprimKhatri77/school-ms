import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * The page numbers to show: first, last and the current page with one
 * neighbour each side; "gap" stands for a run of hidden pages.
 */
export function pageWindow(
  page: number,
  totalPages: number,
): (number | "gap")[] {
  const shown = new Set<number>();
  for (const n of [1, totalPages, page - 1, page, page + 1]) {
    if (n >= 1 && n <= totalPages) shown.add(n);
  }
  const sorted = [...shown].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  let prev = 0;
  for (const n of sorted) {
    if (n - prev > 1) out.push("gap");
    out.push(n);
    prev = n;
  }
  return out;
}

const ARROW =
  "grid size-8 place-items-center rounded-full text-muted-foreground transition-[background-color,color] hover:bg-foreground/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";

/**
 * A pill-shaped page switcher below a list: previous and next arrows around
 * the page numbers, with the current page raised. Nothing shows for one page.
 */
export function Pager({
  page,
  totalPages,
  href,
  label,
}: {
  page: number;
  totalPages: number;
  href: (page: number) => string;
  label: string;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label={label}>
      <div className="inline-flex items-center gap-1 rounded-full p-1 inset-well">
        {page > 1 ? (
          <Link
            href={href(page - 1)}
            aria-label="Previous page"
            className={ARROW}
          >
            <CaretLeftIcon className="size-4" />
          </Link>
        ) : (
          <span
            aria-disabled="true"
            aria-label="Previous page"
            className={cn(ARROW, "opacity-40 hover:bg-transparent")}
          >
            <CaretLeftIcon className="size-4" />
          </span>
        )}
        {pageWindow(page, totalPages).map((item, index) => {
          if (item === "gap") {
            return (
              <span
                key={`gap-${index}`}
                aria-hidden
                className="grid h-8 min-w-6 place-items-center text-sm text-muted-foreground"
              >
                …
              </span>
            );
          }
          const base =
            "grid h-8 min-w-8 place-items-center rounded-full px-2 text-sm tabular-nums";
          return item === page ? (
            <span
              key={item}
              aria-current="page"
              className={cn(base, "raised font-medium text-foreground")}
            >
              {item}
            </span>
          ) : (
            <Link
              key={item}
              href={href(item)}
              className={cn(
                base,
                "text-muted-foreground transition-[background-color,color,box-shadow] hover:bg-foreground/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
              )}
            >
              {item}
            </Link>
          );
        })}
        {page < totalPages ? (
          <Link href={href(page + 1)} aria-label="Next page" className={ARROW}>
            <CaretRightIcon className="size-4" />
          </Link>
        ) : (
          <span
            aria-disabled="true"
            aria-label="Next page"
            className={cn(ARROW, "opacity-40 hover:bg-transparent")}
          >
            <CaretRightIcon className="size-4" />
          </span>
        )}
      </div>
    </nav>
  );
}
