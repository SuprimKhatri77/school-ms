import { ArrowLeftIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";

/**
 * A link up one level, above a page's header: from a course to My courses,
 * from an assignment to its course. The area header names the area.
 */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon aria-hidden className="size-3.5" />
      {label}
    </Link>
  );
}
