"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { NepaliDatePicker } from "bikram-sambat-react";
import { type BSDate, fromNepaliDigits, parseBsDate } from "bikram-sambat-ts";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { inputClassName } from "./input-class";
import { bsToIso, isoToBs, todayIso } from "@/lib/dates/dates";
import { useDateSettings } from "@/providers/date-settings-provider";

type DateFieldProps = {
  /** Also used as the input's name. */
  id: string;
  label: ReactNode;
  /**
   * A Gregorian ISO date ("2026-12-17"), or "" for none. Like the browser's
   * own date input, it's "" while the typed text isn't a usable date.
   */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** A line under the input, such as what a blank date means. */
  description?: ReactNode;
  /** The first date allowed, as an ISO date. */
  min?: string;
  /** The last date allowed, as an ISO date. */
  max?: string;
  required?: boolean;
  disabled?: boolean;
};

/** A BS date for an ISO one, or undefined when there is none to show. */
function toBs(iso: string | undefined): BSDate | undefined {
  if (!iso) return undefined;
  try {
    return isoToBs(iso);
  } catch {
    return undefined;
  }
}

/**
 * A labelled date input in the institution's calendar: a Bikram Sambat picker,
 * or the browser's date input for Gregorian. Either way the value, and what a
 * form submits under `id`, is a Gregorian ISO date, which is what the API
 * takes.
 */
export function DateField({
  id,
  label,
  value,
  onChange,
  error,
  description,
  min,
  max,
  required,
  disabled,
}: DateFieldProps) {
  const { calendar, timeZone } = useDateSettings();
  const errorId = error ? `${id}-error` : undefined;
  const descriptionId = description ? `${id}-description` : undefined;
  const describedBy =
    [errorId, descriptionId].filter(Boolean).join(" ") || undefined;
  // A stored date beyond what the BS calendar covers (1979–2100) gets the
  // Gregorian input, so it stays visible and can be changed.
  const useBs =
    calendar === "bs" && (value === "" || toBs(value) !== undefined);

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {useBs ? (
        <BsDateInput
          id={id}
          value={value}
          onChange={onChange}
          invalid={Boolean(error)}
          describedBy={describedBy}
          min={min}
          max={max}
          required={required}
          disabled={disabled}
          timeZone={timeZone}
        />
      ) : (
        <input
          id={id}
          name={id}
          type="date"
          className={inputClassName}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          min={min}
          max={max}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
        />
      )}
      {description ? (
        <FieldDescription id={descriptionId}>{description}</FieldDescription>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}

type BsDateInputProps = Pick<
  DateFieldProps,
  "id" | "value" | "onChange" | "min" | "max" | "required" | "disabled"
> & { invalid: boolean; describedBy?: string; timeZone: string };

/** No date to hold: the picker shows the field's value. */
const NOT_HOLDING = null;

function BsDateInput({
  id,
  value,
  onChange,
  invalid,
  describedBy,
  min,
  max,
  required,
  disabled,
  timeZone,
}: BsDateInputProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  // While the typed text isn't a usable date the value is "", but the picker
  // keeps the date it showed: a new value would make it replace the text
  // being typed.
  const [held, setHeld] = useState<BSDate | undefined | null>(NOT_HOLDING);
  const pickerValue = held === NOT_HOLDING ? toBs(value) : held;

  /** The ISO date for typed text, if it is a date within min and max. */
  const typedIso = (text: string): string | undefined => {
    try {
      const iso = bsToIso(parseBsDate(fromNepaliDigits(text)));
      if ((min && iso < min) || (max && iso > max)) return undefined;
      return iso;
    } catch {
      return undefined;
    }
  };

  const checkText = (text: string) => {
    const trimmed = text.trim();
    // The picker reports clearing and complete dates itself.
    if (trimmed === "") return setHeld(NOT_HOLDING);
    const iso = typedIso(trimmed);
    if (iso) {
      setHeld(NOT_HOLDING);
      onChange(iso);
    } else {
      setHeld((current) => (current === NOT_HOLDING ? pickerValue : current));
      onChange("");
    }
  };

  // WORKAROUND: NepaliDatePicker (bikram-sambat-react 0.2.0) only calls
  // onChange for a complete, valid, in-range date, so a half-typed or wrong
  // date would leave the previous value in the form. Read its text after its
  // own handlers (mask, padding) have run. Follow-up: an onTextChange or
  // validity callback upstream, then drop this.
  const scheduleCheck = (target: EventTarget) => {
    if (target instanceof HTMLInputElement && target.type === "text") {
      setTimeout(() => checkText(target.value), 0);
    }
  };

  // WORKAROUND: the picker has no prop for aria-invalid; it sets it only for
  // text it can't read. Follow-up: an `invalid` prop upstream.
  useEffect(() => {
    const input = rootRef.current?.querySelector("input[type=text]");
    if (!input) return;
    if (invalid) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }, [invalid]);

  return (
    <div
      ref={rootRef}
      onInput={(event) => scheduleCheck(event.target)}
      onBlur={(event) => scheduleCheck(event.target)}
    >
      <NepaliDatePicker
        id={id}
        value={pickerValue}
        onChange={(date) => {
          setHeld(NOT_HOLDING);
          onChange(date ? bsToIso(date) : "");
        }}
        minDate={toBs(min)}
        maxDate={toBs(max)}
        today={toBs(todayIso(timeZone))}
        clearable={!required}
        required={required}
        disabled={disabled}
        aria-describedby={describedBy}
        className="w-full"
        classNames={{ field: invalid ? "nc-invalid" : undefined }}
      />
      {/* The picker's own hidden input would submit the BS date. */}
      <input type="hidden" name={id} value={value} disabled={disabled} />
    </div>
  );
}
