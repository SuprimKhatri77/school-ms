import type { ReactNode } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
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
  const fieldLabel = <FieldLabel htmlFor={id}>{label}</FieldLabel>;
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [errorId, descriptionId].filter(Boolean).join(" ") || undefined;

  return (
    <Field data-invalid={Boolean(error)} className={className}>
      {labelAside ? (
        <div className="flex items-center justify-between gap-2">
          {fieldLabel}
          {labelAside}
        </div>
      ) : (
        fieldLabel
      )}
      <input
        id={id}
        name={id}
        type={type}
        autoComplete={autoComplete}
        className={inputClassName}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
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
