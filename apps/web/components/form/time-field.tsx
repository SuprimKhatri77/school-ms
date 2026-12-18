import type { ReactNode } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { inputClassName } from "./input-class";

type TimeFieldProps = {
  /** Also used as the input's name. */
  id: string;
  label: ReactNode;
  /** A time of day, "HH:MM" on a 24-hour clock, or "" for none. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** A line under the input, such as what a blank time means. */
  description?: ReactNode;
  required?: boolean;
  disabled?: boolean;
};

/**
 * A labelled time input, drawn like DateField's Gregorian input. The value is
 * "HH:MM", which is what the API takes.
 */
export function TimeField({
  id,
  label,
  value,
  onChange,
  error,
  description,
  required,
  disabled,
}: TimeFieldProps) {
  const errorId = error ? `${id}-error` : undefined;
  const descriptionId = description ? `${id}-description` : undefined;
  const describedBy =
    [errorId, descriptionId].filter(Boolean).join(" ") || undefined;

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input
        id={id}
        name={id}
        type="time"
        className={inputClassName}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      />
      {description ? (
        <FieldDescription id={descriptionId}>{description}</FieldDescription>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}
