import type { ReactNode } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { inputClassName } from "./input-class";

type TextFieldProps = {
  /** Also used as the input's name. */
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: "text" | "email" | "password" | "tel" | "url";
  autoComplete?: string;
  /** Shown at the end of the label row, like a "Forgot password?" link. */
  labelAside?: ReactNode;
  /** A line under the input on what to enter. */
  description?: ReactNode;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  disabled?: boolean;
  className?: string;
};

/**
 * The label floats: while the field is empty and not focused it sits on the
 * line like a placeholder, and it moves up to its usual place, above the
 * line, once the field is focused, filled or autofilled. Pure CSS, so
 * autofill that React never hears about still lifts it. Raised, it sits exactly where a
 * dropdown's or date's label does, so fields in a row line up.
 */
const floatingLabelClassName =
  "pointer-events-none order-1 origin-top-left transition-[translate,scale,color] duration-200 ease-out-expo motion-reduce:transition-none peer-placeholder-shown:translate-y-[30px] peer-placeholder-shown:scale-[1.12] peer-placeholder-shown:font-normal peer-autofill:translate-y-0 peer-autofill:scale-100 peer-autofill:font-medium peer-focus:translate-y-0 peer-focus:scale-100 peer-focus:font-medium";
/** Muted while it stands in for a placeholder; red, wherever it sits, on an error. */
const labelColour = {
  ok: "peer-placeholder-shown:text-muted-foreground peer-autofill:text-foreground peer-focus:text-foreground",
  error: "text-destructive",
};

/** A labelled text input with its validation message. */
export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  type,
  autoComplete,
  labelAside,
  description,
  placeholder,
  maxLength,
  required,
  disabled,
  className,
}: TextFieldProps) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [errorId, descriptionId].filter(Boolean).join(" ") || undefined;

  return (
    <Field data-invalid={Boolean(error)} className={className}>
      {/* The input comes first in the markup and shows second (order), so
          the label laid out above it can follow its state. */}
      <div className="relative flex flex-col gap-1.5">
        <input
          id={id}
          name={id}
          type={type}
          autoComplete={autoComplete}
          className={cn(
            inputClassName,
            // An example only shows once the label has moved out of its way.
            "peer order-2 placeholder:text-transparent focus:placeholder:text-muted-foreground/70",
          )}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          // A blank placeholder lets CSS tell an empty field from a filled one.
          placeholder={placeholder ?? " "}
          maxLength={maxLength}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
        />
        <FieldLabel
          htmlFor={id}
          className={cn(
            floatingLabelClassName,
            error ? labelColour.error : labelColour.ok,
          )}
        >
          {label}
        </FieldLabel>
        {labelAside ? (
          <div className="absolute top-0 right-0">{labelAside}</div>
        ) : null}
      </div>
      {description ? (
        <FieldDescription id={descriptionId}>{description}</FieldDescription>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}
