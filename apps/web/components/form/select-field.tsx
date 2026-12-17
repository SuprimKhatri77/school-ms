import { CaretDownIcon } from "@phosphor-icons/react/ssr";
import type { ReactNode } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { inputClassName } from "./input-class";

export type SelectOption = { value: string; label: string };
/** Options under a heading, such as time zones under their region. */
export type SelectGroup = { label: string; options: SelectOption[] };

type SelectFieldProps = {
  /** Also used as the select's name. */
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  options: readonly (SelectOption | SelectGroup)[];
  error?: string;
  description?: ReactNode;
  disabled?: boolean;
  className?: string;
};

/**
 * A labelled list to pick one from. The browser's own select: on phones it
 * opens the system picker, and typing jumps through a long list.
 */
export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  error,
  description,
  disabled,
  className,
}: SelectFieldProps) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [errorId, descriptionId].filter(Boolean).join(" ") || undefined;

  return (
    <Field data-invalid={Boolean(error)} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <select
          id={id}
          name={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(inputClassName, "appearance-none pr-9")}
        >
          {options.map((option) =>
            "options" in option ? (
              <optgroup key={option.label} label={option.label}>
                {option.options.map((child) => (
                  <option key={child.value} value={child.value}>
                    {child.label}
                  </option>
                ))}
              </optgroup>
            ) : (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ),
          )}
        </select>
        <CaretDownIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
      </div>
      {description ? (
        <FieldDescription id={descriptionId}>{description}</FieldDescription>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}
