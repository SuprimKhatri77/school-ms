"use client";

import {
  ProgramBodySchema,
  UpdateProgramBodySchema,
  type AdvancesBy,
  type Program,
} from "@repo/types";
import { useState } from "react";
import { CheckboxField } from "@/components/form/checkbox-field";
import { ChoiceField } from "@/components/form/choice-field";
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

/** What the dialog sends; is_active only when editing. */
export type ProgramFormBody = {
  code: string;
  name: string;
  description?: string;
  advances_by: AdvancesBy;
  is_active?: boolean;
};

type Values = {
  code: string;
  name: string;
  description: string;
  advances_by: AdvancesBy;
  is_active: boolean;
};

const EMPTY: Values = {
  code: "",
  name: "",
  description: "",
  advances_by: "year",
  is_active: true,
};

const valuesOf = (program?: Program): Values =>
  program
    ? {
        code: program.code,
        name: program.name,
        description: program.description ?? "",
        advances_by: program.advances_by,
        is_active: program.is_active,
      }
    : EMPTY;

const CHOICES = [
  {
    value: "year",
    label: "Every year",
    detail: "Schools, and yearly university programs",
  },
  { value: "term", label: "Every term", detail: "Semester programs" },
] as const;

/** Adds a program, or edits one when `program` is given. */
export function ProgramDialog({
  program,
  title,
  description,
  submitLabel,
  trigger,
  onSubmit,
}: {
  program?: Program;
  title: string;
  description?: React.ReactNode;
  submitLabel: string;
  trigger: React.ReactElement;
  /** Saves the program and returns the API's message. */
  onSubmit: (body: ProgramFormBody) => Promise<string>;
}) {
  const editing = Boolean(program);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Values>(valuesOf(program));
  const form = useApiForm(
    editing ? UpdateProgramBodySchema : ProgramBodySchema,
    onSubmit,
    { onDone: () => setOpen(false) },
  );

  function set<Field extends keyof Values>(field: Field, value: Values[Field]) {
    setValues((current) => ({ ...current, [field]: value }));
    form.clearFieldError(field);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setValues(valuesOf(program));
          form.reset();
        }
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent
        title={title}
        description={description}
        className="max-w-xl"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit({
              code: values.code.trim(),
              name: values.name.trim(),
              description: values.description.trim() || undefined,
              advances_by: values.advances_by,
              ...(editing ? { is_active: values.is_active } : {}),
            });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError}</FormAlert>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                id="program-code"
                label="Code"
                value={values.code}
                onChange={(value) => set("code", value.toUpperCase())}
                error={form.fieldErrors.code}
                description="Capital letters, digits and dashes, such as SCHOOL or BSC-CSIT."
                spellCheck={false}
                maxLength={20}
                required
              />
              <TextField
                id="program-name"
                label="Name"
                value={values.name}
                onChange={(value) => set("name", value)}
                error={form.fieldErrors.name}
                maxLength={120}
                required
              />
              <ChoiceField
                id="program-advances_by"
                legend="Moves up"
                value={values.advances_by}
                onChange={(value) => set("advances_by", value)}
                choices={CHOICES}
                error={form.fieldErrors.advances_by}
                className="sm:col-span-2"
              />
              <TextAreaField
                id="program-description"
                label="Description"
                value={values.description}
                onChange={(value) => set("description", value)}
                error={form.fieldErrors.description}
                maxLength={2000}
                className="sm:col-span-2"
              />
              {editing ? (
                <CheckboxField
                  id="program-is_active"
                  label="Active"
                  detail="A retired program keeps its sections but is hidden when adding new ones."
                  checked={values.is_active}
                  onChange={(checked) => set("is_active", checked)}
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
