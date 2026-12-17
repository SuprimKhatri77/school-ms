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
 * One of a few options, all in view: radio buttons drawn as tiles. Arrow
 * keys move between them, as with any radio group.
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
        className={cn("mb-2 text-xs leading-none", error && "text-destructive")}
      >
        {legend}
      </legend>
      <div className="grid gap-2 sm:grid-flow-col sm:auto-cols-fr">
        {choices.map((choice) => {
          const inputId = `${id}-${choice.value}`;
          return (
            <label
              key={choice.value}
              htmlFor={inputId}
              className="flex cursor-pointer items-start gap-3 border border-input bg-background px-3 py-2.5 transition-colors hover:bg-accent has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-not-allowed has-disabled:opacity-50"
            >
              <input
                id={inputId}
                type="radio"
                name={id}
                value={choice.value}
                checked={value === choice.value}
                onChange={() => onChange(choice.value)}
                className="mt-0.5 size-4 shrink-0 accent-primary"
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium">{choice.label}</span>
                {choice.detail ? (
                  <span className="text-[13px] text-muted-foreground">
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
