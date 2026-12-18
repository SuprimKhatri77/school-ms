import type { Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * The quiet second action beside a filled button: an icon and a label whose
 * underline draws in from the left on hover. Pairs with ApplyButton so a
 * section never shows two buttons of equal weight.
 */
export function TextAction({
  href,
  icon: IconComponent,
  children,
  tone = "default",
  className,
}: {
  href: string;
  icon?: Icon;
  children: React.ReactNode;
  /** "onDeep" for the dark footer. */
  tone?: "default" | "onDeep";
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group/text relative inline-flex items-center gap-2 rounded-sm py-1 text-[15px] font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-4",
        tone === "default"
          ? "text-link focus-visible:outline-ring"
          : "text-deep-foreground focus-visible:outline-deep-foreground",
        className,
      )}
    >
      {IconComponent ? (
        <IconComponent
          aria-hidden
          className="size-[18px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/text:-rotate-8 motion-reduce:transition-none"
        />
      ) : null}
      <span className="relative">
        {children}
        <span
          aria-hidden
          className="absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-left scale-x-0 bg-current transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/text:scale-x-100 group-focus-visible/text:scale-x-100 motion-reduce:transition-none"
        />
      </span>
    </Link>
  );
}
