"use client";

import { SubjectBodySchema, type Subject, type SubjectBody } from "@repo/types";
import { useState } from "react";
import { CheckboxField } from "@/components/form/checkbox-field";
import { FormAlert } from "@/components/form/form-alert";
import { TextAreaField } from "@/components/form/text-area-field";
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

type Values = {
  code: string;
  name: string;
  creditHours: string;
  description: string;
  isActive: boolean;
};

function toValues(subject?: Subject): Values {
  return {
    code: subject?.code ?? "",
    name: subject?.name ?? "",
    creditHours:
      subject?.credit_hours === undefined ? "" : String(subject.credit_hours),
    description: subject?.description ?? "",
    isActive: subject?.is_active ?? true,
  };
}

/**
 * Adds or edits a subject in a dialog. Adding leaves "active" out (a new
 * subject is active); editing shows it, so a subject can be retired.
 */
export function SubjectDialog({
  subject,
  title,
  description,
  submitLabel,
  trigger,
  onSubmit,
}: {
  /** The saved values when editing; a blank form when adding. */
  subject?: Subject;
  title: string;
  description?: React.ReactNode;
  submitLabel: string;
  /** The button that opens it. */
  trigger: React.ReactElement;
  /** Saves the subject and returns the API's message. */
  onSubmit: (body: SubjectBody) => Promise<string>;
}) {
  const editing = Boolean(subject);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Values>(() => toValues(subject));
  const form = useApiForm(SubjectBodySchema, onSubmit, {
    onDone: () => setOpen(false),
  });

  function set<K extends keyof Values>(
    field: K,
    value: Values[K],
    errorKey: string,
  ) {
    setValues((current) => ({ ...current, [field]: value }));
    form.clearFieldError(errorKey);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Each opening starts from what's saved, not from an abandoned edit.
        if (next) {
          setValues(toValues(subject));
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
            const credit = values.creditHours.trim();
            form.handleSubmit({
              code: values.code.trim(),
              name: values.name.trim(),
              description: values.description.trim() || undefined,
              credit_hours: credit === "" ? undefined : Number(credit),
              ...(editing ? { is_active: values.isActive } : {}),
            });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError}</FormAlert>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                id="subject-name"
                label="Name"
                value={values.name}
                onChange={(value) => set("name", value, "name")}
                error={form.fieldErrors.name}
                maxLength={120}
                required
                className="sm:col-span-2"
              />
              <TextField
                id="subject-code"
                label="Code"
                value={values.code}
                onChange={(value) => set("code", value.toUpperCase(), "code")}
                error={form.fieldErrors.code}
                description="Capital letters, digits and dashes, such as MATH or CS-101."
                spellCheck={false}
                maxLength={20}
                required
              />
              <TextField
                id="subject-credit-hours"
                label="Credit hours"
                value={values.creditHours}
                onChange={(value) => set("creditHours", value, "credit_hours")}
                error={form.fieldErrors.credit_hours}
                description="For universities. Schools usually leave it empty."
                inputMode="decimal"
              />
              <TextAreaField
                id="subject-description"
                label="Description"
                value={values.description}
                onChange={(value) => set("description", value, "description")}
                error={form.fieldErrors.description}
                maxLength={2000}
                className="sm:col-span-2"
              />
              {editing ? (
                <CheckboxField
                  id="subject-active"
                  label="Active"
                  detail="A retired subject stays in past courses but can't be added to a curriculum."
                  checked={values.isActive}
                  onChange={(checked) => set("isActive", checked, "is_active")}
                  className="sm:col-span-2"
                />
              ) : null}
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
