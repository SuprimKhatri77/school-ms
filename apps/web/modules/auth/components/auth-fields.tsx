"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import {
  ArrowRightIcon,
  EyeIcon,
  EyeSlashIcon,
  type IconProps,
} from "@phosphor-icons/react";
import { Field, FieldError } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type WellFieldProps = {
  /** Also used as the input's name. */
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: "text" | "email" | "password";
  autoComplete?: string;
  placeholder?: string;
  icon: ComponentType<IconProps>;
  /** Shown at the end of the label row, like "Forgot it?". */
  labelAside?: ReactNode;
};

/**
 * A labelled input in a pressed-in well, with an icon on the left. A
 * password field gets a show/hide button. Same wiring as TextField: the
 * error is announced and tied to the input with aria-describedby.
 */
export function WellField({
  id,
  label,
  value,
  onChange,
  error,
  type = "text",
  autoComplete,
  placeholder,
  icon: Icon,
  labelAside,
}: WellFieldProps) {
  const [shown, setShown] = useState(false);
  const errorId = error ? `${id}-error` : undefined;
  const isPassword = type === "password";

  return (
    <Field data-invalid={Boolean(error)} className="gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
        <label
          htmlFor={id}
          className={cn("font-medium", error && "text-destructive")}
        >
          {label}
        </label>
        {labelAside}
      </div>
      <div
        className={cn(
          "flex h-[42px] items-center rounded-xl bg-tint shadow-(--shadow-well) transition-[box-shadow,background-color] duration-200 focus-within:bg-white focus-within:shadow-[0_0_0_1px_var(--border-strong),0_0_0_4px_var(--selected)] motion-reduce:transition-none",
          error &&
            "shadow-[0_0_0_1px_var(--destructive),inset_0_1px_2px_rgb(0_0_0/0.07)] focus-within:shadow-[0_0_0_1px_var(--destructive),0_0_0_4px_rgb(177_36_28/0.14)]",
        )}
      >
        <Icon
          aria-hidden
          className="ml-3 size-4 shrink-0 text-muted-foreground"
        />
        <input
          id={id}
          name={id}
          type={isPassword && shown ? "text" : type}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={errorId}
          className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 text-[14.5px] text-foreground outline-none placeholder:text-muted-foreground/70"
        />
        {isPassword ? (
          <button
            type="button"
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            onClick={() => setShown((current) => !current)}
            className="h-full rounded-r-xl px-3 text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            {shown ? (
              <EyeSlashIcon aria-hidden className="size-4" />
            ) : (
              <EyeIcon aria-hidden className="size-4" />
            )}
          </button>
        ) : null}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}

/** The full-width pillow button with the arrow that nudges on hover. */
export function AuthSubmit({
  children,
  disabled,
  type = "submit",
  onClick,
  tone = "primary",
}: {
  children: ReactNode;
  disabled?: boolean;
  type?: "submit" | "button";
  onClick?: () => void;
  tone?: "primary" | "quiet";
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-medium outline-none transition-[transform,filter] duration-200 hover:-translate-y-px hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-0 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        tone === "primary"
          ? "bg-primary text-white shadow-(--shadow-pillow)"
          : "bg-white text-foreground shadow-(--shadow-raised)",
      )}
    >
      {children}
      <ArrowRightIcon
        aria-hidden
        className="size-3.5 transition-transform duration-200 group-hover:translate-x-[3px] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
      />
    </button>
  );
}
