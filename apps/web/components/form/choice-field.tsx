import type { ReactNode } from "react";
import { FieldError } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export type Choice<Value extends string> = {
  value: Value;
  label: ReactNode;
  /** A line under the label, such as an example. */
  detail?: ReactNode;
};

type ChoiceFieldProps<Value extends string> = {
  /** Also used as the radios' name. */
  id: string;
  legend: ReactNode;
  value: Value;
  onChange: (value: Value) => void;
  choices: readonly Choice<Value>[];
  error?: string;
  disabled?: boolean;
  className?: string;
};

/**
 * One of a few options, all in view: plain radio buttons in a row (stacked on
 * phones), with no box around each one. Arrow keys move between them, as
 * with any radio group.
 */
export function ChoiceField<Value extends string>({
  id,
  legend,
  value,
  onChange,
  choices,
  error,
  disabled,
  className,
}: ChoiceFieldProps<Value>) {
  const errorId = error ? `${id}-error` : undefined;

  return (
    <fieldset
      className={cn("flex flex-col gap-2", className)}
      aria-describedby={errorId}
      disabled={disabled}
    >
      <legend
        className={cn(
          "mb-2 text-[12.5px] leading-none font-medium",
          error && "text-destructive",
        )}
      >
        {legend}
      </legend>
      <div className="flex flex-col gap-x-6 gap-y-2.5 sm:flex-row sm:flex-wrap">
        {choices.map((choice) => {
          const inputId = `${id}-${choice.value}`;
          return (
            <label
              key={choice.value}
              htmlFor={inputId}
              className="group/choice flex cursor-pointer items-start gap-2.5 has-disabled:cursor-not-allowed has-disabled:opacity-50"
            >
              <input
                id={inputId}
                type="radio"
                name={id}
                value={choice.value}
                checked={value === choice.value}
                onChange={() => onChange(choice.value)}
                className="peer mt-0.5 size-4 shrink-0 cursor-[inherit] accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm">{choice.label}</span>
                {choice.detail ? (
                  <span className="text-[12.5px] text-muted-foreground">
                    {choice.detail}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </fieldset>
  );
}
