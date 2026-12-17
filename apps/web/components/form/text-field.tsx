import type { ReactNode } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { cn } from "@/lib/utils";
import {
  floatingLabelClassName,
  floatingLabelColour,
  inputClassName,
} from "./input-class";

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
  /** The phone keyboard to show, such as "decimal" for a number. */
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  /** Off for codes and other text that isn't words. */
  spellCheck?: boolean;
  required?: boolean;
  disabled?: boolean;
  className?: string;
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
  inputMode,
  spellCheck,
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
          inputMode={inputMode}
          spellCheck={spellCheck}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
        />
        <FieldLabel
          htmlFor={id}
          className={cn(
            floatingLabelClassName,
            error ? floatingLabelColour.error : floatingLabelColour.ok,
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
