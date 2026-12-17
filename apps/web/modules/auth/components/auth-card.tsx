import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const cardClassName = "w-full text-foreground";

/** The block each auth page sits in; the layout supplies the width and background. */
export function AuthCard({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn(cardClassName, className)} {...props} />;
}

/** AuthCard as a form. Validation runs in the component, not the browser. */
export function AuthCardForm({ className, ...props }: ComponentProps<"form">) {
  return (
    <form className={cn(cardClassName, className)} noValidate {...props} />
  );
}

/** A link at the bottom of a card, like "Back to sign in". */
export function AuthCardLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <p className="mt-5 text-sm">
      <Link
        className="rounded-sm font-medium text-link underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        href={href}
      >
        {children}
      </Link>
    </p>
  );
}
