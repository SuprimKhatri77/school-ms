import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type CheckboxFieldProps = {
  /** Also used as the checkbox's name. */
  id: string;
  label: ReactNode;
  /** A line under the label on what ticking it means. */
  detail?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
};

/** A plain checkbox with its label, drawn like ChoiceField's radios. */
export function CheckboxField({
  id,
  label,
  detail,
  checked,
  onChange,
  disabled,
  className,
}: CheckboxFieldProps) {
  const detailId = detail ? `${id}-detail` : undefined;
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex w-fit cursor-pointer items-start gap-2.5 has-disabled:cursor-not-allowed has-disabled:opacity-50",
        className,
      )}
    >
      <input
        id={id}
        name={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
        aria-describedby={detailId}
        className="mt-0.5 size-4 shrink-0 cursor-[inherit] accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      <span className="flex min-w-0 flex-col">
        <span className="text-sm">{label}</span>
        {detail ? (
          <span id={detailId} className="text-[12.5px] text-muted-foreground">
            {detail}
          </span>
        ) : null}
      </span>
    </label>
  );
}
