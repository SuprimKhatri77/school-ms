import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const cardClassName = "grid w-full gap-4 text-foreground";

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

/** The page's heading and the line of help under it. */
export function AuthHeading({
  title,
  children,
}: {
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="grid gap-2.5">
      <h1 className="font-serif text-[30px] leading-[1.15] font-normal">
        {title}
      </h1>
      {children ? (
        <p className="text-[14.5px] text-muted-foreground">{children}</p>
      ) : null}
    </div>
  );
}

/** The small line under a form, like "Applying for a child? Create an account". */
export function AuthSwitch({ children }: { children: ReactNode }) {
  return (
    <p className="text-center text-sm text-muted-foreground">{children}</p>
  );
}

/** A text link in the site's style: stone blue, underline grows in on hover. */
export function AuthLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-sm bg-[linear-gradient(currentColor,currentColor)] bg-[length:0_1px] bg-[position:0_100%] bg-no-repeat font-medium text-link outline-none transition-[background-size] duration-300 hover:bg-[length:100%_1px] focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
        className,
      )}
    >
      {children}
    </Link>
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
    <AuthSwitch>
      <AuthLink href={href}>{children}</AuthLink>
    </AuthSwitch>
  );
}
