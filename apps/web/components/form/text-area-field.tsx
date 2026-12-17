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

type TextAreaFieldProps = {
  /** Also used as the textarea's name. */
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** A line under the field on what to enter. */
  description?: ReactNode;
  placeholder?: string;
  maxLength?: number;
  disabled?: boolean;
  className?: string;
};

/**
 * A labelled multi-line text field, drawn like TextField (a line underneath,
 * a floating label) and growing with its text from two lines.
 */
export function TextAreaField({
  id,
  label,
  value,
  onChange,
  error,
  description,
  placeholder,
  maxLength,
  disabled,
  className,
}: TextAreaFieldProps) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [errorId, descriptionId].filter(Boolean).join(" ") || undefined;

  return (
    <Field data-invalid={Boolean(error)} className={className}>
      <div className="relative flex flex-col gap-1.5">
        <textarea
          id={id}
          name={id}
          rows={2}
          className={cn(
            inputClassName,
            "peer order-2 h-auto min-h-[34px] resize-none py-[7px] leading-5 field-sizing-content placeholder:text-transparent focus:placeholder:text-muted-foreground/70",
          )}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          // A blank placeholder lets CSS tell an empty field from a filled one.
          placeholder={placeholder ?? " "}
          maxLength={maxLength}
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
      </div>
      {description ? (
        <FieldDescription id={descriptionId}>{description}</FieldDescription>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}
