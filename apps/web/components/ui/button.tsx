import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

const buttonClasses = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center rounded-md border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[background-color,color,border-color,transform,filter,box-shadow] duration-150 outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-busy:opacity-100 aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "gloss-primary bg-primary text-primary-foreground",
        outline:
          "gloss-quiet border-input bg-field aria-expanded:bg-accent aria-expanded:text-accent-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_6%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground",
        destructive:
          "text-destructive hover:bg-bad-bg focus-visible:outline-destructive/60",
        link: "text-link underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-[34px] gap-2 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        xs: "h-7 gap-1 px-2 text-xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-2.5 text-[13px] has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5",
        icon: "size-[34px]",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
        /**
         * A row action drawn as an icon: muted until hovered, the icon lifts
         * a touch on hover and the button presses in. Pair with Hint and an
         * aria-label.
         */
        action:
          "h-8 min-w-8 px-2 text-muted-foreground hover:bg-hover hover:text-foreground active:scale-90 [&_svg]:transition-transform [&_svg]:duration-150 [&_svg]:ease-out-expo hover:[&_svg]:-translate-y-px hover:[&_svg]:scale-110 motion-reduce:[&_svg]:transition-none motion-reduce:active:scale-100",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

/**
 * A button's classes, for links and other elements that look like buttons.
 * Merged, so the variant's border wins over the base's transparent one.
 */
function buttonVariants(props?: Parameters<typeof buttonClasses>[0]) {
  return cn(buttonClasses(props));
}

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonClasses> & {
    /**
     * While true the button keeps its width, shows a spinner over its label,
     * and can't be pressed again. Screen readers hear it as busy.
     */
    pending?: boolean;
  };

function Button({
  className,
  variant = "default",
  size = "default",
  pending = false,
  disabled,
  focusableWhenDisabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={buttonVariants({ variant, size, className })}
      disabled={disabled || pending}
      // Keeps the focus on the button while it works, instead of dropping it
      // to the page.
      focusableWhenDisabled={focusableWhenDisabled ?? pending}
      aria-busy={pending || undefined}
      {...props}
    >
      {pending ? (
        <>
          {/* The label stays in the layout, so the width doesn't change. */}
          <span className="contents text-transparent [&_*]:invisible">
            {children}
          </span>
          <Spinner className="absolute inset-0 m-auto" />
        </>
      ) : (
        children
      )}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
