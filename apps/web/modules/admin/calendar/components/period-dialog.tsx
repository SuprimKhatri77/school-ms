"use client";

import {
  AcademicTermBodySchema,
  type AcademicTermBody,
  AcademicYearBodySchema,
  type AcademicYearBody,
} from "@repo/types";
import { useState } from "react";
import { DateField } from "@/components/form/date-field";
import { FormAlert } from "@/components/form/form-alert";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { useApiForm } from "@/lib/forms/use-api-action";

/** A year and a term are both a name and a span of dates. */
type Period = AcademicYearBody & AcademicTermBody;

const SCHEMAS = {
  year: AcademicYearBodySchema,
  term: AcademicTermBodySchema,
} as const;

const EMPTY: Period = { name: "", starts_on: "", ends_on: "" };

/**
 * Adds or edits an academic year or a term in a dialog. The dates are picked
 * in the school's calendar and sent as Gregorian; min and max keep a term's
 * dates within its year.
 */
export function PeriodDialog({
  kind,
  period,
  title,
  description,
  submitLabel,
  trigger,
  min,
  max,
  onSubmit,
}: {
  kind: "year" | "term";
  /** The saved values when editing; a blank form when adding. */
  period?: Period;
  title: string;
  description?: React.ReactNode;
  submitLabel: string;
  /** The button that opens it. */
  trigger: React.ReactElement;
  min?: string;
  max?: string;
  /** Saves the period and returns the API's message. */
  onSubmit: (body: Period) => Promise<string>;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Period>(period ?? EMPTY);
  const form = useApiForm(SCHEMAS[kind], onSubmit, {
    onDone: () => setOpen(false),
  });

  function set(field: keyof Period, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    form.clearFieldError(field);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Each opening starts from what's saved, not from an abandoned edit.
        if (next) {
          setValues(period ?? EMPTY);
          form.reset();
        }
        // Closing mid-save would hide the outcome.
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent title={title} description={description}>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit({ ...values, name: values.name.trim() });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError}</FormAlert>
            <TextField
              id={`${kind}-name`}
              label="Name"
              value={values.name}
              onChange={(value) => set("name", value)}
              error={form.fieldErrors.name}
              placeholder={kind === "year" ? "2083/84" : "First term"}
              maxLength={50}
              required
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <DateField
                id={`${kind}-starts_on`}
                label="Start date"
                value={values.starts_on}
                onChange={(value) => set("starts_on", value)}
                error={form.fieldErrors.starts_on}
                min={min}
                max={max}
                required
              />
              <DateField
                id={`${kind}-ends_on`}
                label="End date"
                value={values.ends_on}
                onChange={(value) => set("ends_on", value)}
                error={form.fieldErrors.ends_on}
                min={values.starts_on || min}
                max={max}
                required
              />
            </div>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <DialogClose
                render={<Button variant="outline" disabled={form.pending} />}
              >
                Cancel
              </DialogClose>
              <Button type="submit" pending={form.pending}>
                {submitLabel}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
