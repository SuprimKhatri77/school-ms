"use client";

import {
  postApiV1ApplicationsByIdSubmit,
  putApiV1ApplicationsById,
} from "@repo/api-client";
import {
  SaveApplicationBodySchema,
  type ApplicationDetail,
  type PublicField,
} from "@repo/types";
import { type ReactNode, useRef, useState } from "react";
import { WriteControls } from "@/components/layout/read-only";
import { ChoiceField } from "@/components/form/choice-field";
import { DateField } from "@/components/form/date-field";
import { FormAlert } from "@/components/form/form-alert";
import { SelectField } from "@/components/form/select-field";
import { TextAreaField } from "@/components/form/text-area-field";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { todayIso } from "@/lib/dates/dates";
import { useApiForm } from "@/lib/forms/use-api-action";
import { useDateSettings } from "@/providers/date-settings-provider";
import {
  draftFromApplication,
  draftToBody,
  isDirty,
  type ApplicationDraft,
} from "../rules";
import { DocumentsSection } from "./application-documents";

type Intent = "save" | "submit";

/** Past this many choices a dropdown with search reads better than radios. */
const MAX_RADIOS = 5;

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

/** A label that says when the question has to be answered. */
const labelFor = (label: string, required: boolean): ReactNode =>
  required ? (
    <>
      {label} <span className="text-muted-foreground">(required)</span>
    </>
  ) : (
    label
  );

/**
 * The form of a draft that can still be changed. "Save draft" keeps what is
 * filled in; "Submit application" saves it and then sends it to the school.
 * The API's messages land by the field they are about.
 */
export function ApplicationForm({
  application,
  closesOn,
}: {
  application: ApplicationDetail;
  /** The closing date, already shown in the school's calendar. */
  closesOn: string;
}) {
  const { timeZone } = useDateSettings();
  const { fields } = application;
  // What the server has, to tell unsaved edits apart. It follows each save
  // here rather than a remount, since the page also refreshes for uploads.
  const [saved, setSaved] = useState(() => draftFromApplication(application));
  const [draft, setDraft] = useState<ApplicationDraft>(saved);
  // The button pressed, read when the form submits. The state is for showing
  // which button is busy.
  const intent = useRef<Intent>("save");
  const [lastIntent, setLastIntent] = useState<Intent>("save");

  const form = useApiForm(SaveApplicationBodySchema, async (body) => {
    const { data } = await putApiV1ApplicationsById({
      client: apiClient,
      path: { id: application.id },
      body,
      throwOnError: true,
    });
    // Saved, even if submitting fails below. The form's own values stay, so
    // nothing typed while this ran is lost; they compare as saved since both
    // are trimmed the same way.
    setSaved(draftFromApplication(data.data as ApplicationDetail));
    if (intent.current === "submit") {
      const { data: submitted } = await postApiV1ApplicationsByIdSubmit({
        client: apiClient,
        path: { id: application.id },
        throwOnError: true,
      });
      return submitted.message;
    }
    return data.message;
  });

  const dirty = isDirty(saved, draft, fields);
  const hasErrors = Object.keys(form.fieldErrors).length > 0;
  const error = (key: string) => form.fieldErrors[key];

  function setBasic(
    key: Exclude<keyof ApplicationDraft, "answers">,
    value: string,
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    form.clearFieldError(key);
  }

  function setAnswer(field: PublicField, value: string) {
    setDraft((current) => ({
      ...current,
      answers: { ...current.answers, [field.id]: value },
    }));
    form.clearFieldError(`answers.${field.id}`);
  }

  function press(next: Intent) {
    intent.current = next;
    setLastIntent(next);
  }

  function renderQuestion(field: PublicField) {
    const id = `answer-${field.id}`;
    const value = draft.answers[field.id] ?? "";
    const label = labelFor(field.label, field.required);
    const common = {
      id,
      value,
      onChange: (next: string) => setAnswer(field, next),
      error: error(`answers.${field.id}`),
    };
    const description = field.help ?? undefined;

    switch (field.kind) {
      case "text":
        return (
          <TextField
            {...common}
            label={label}
            description={description}
            maxLength={200}
          />
        );
      case "long_text":
        return (
          <TextAreaField
            {...common}
            label={label}
            description={description}
            maxLength={2000}
          />
        );
      case "number":
        return (
          <TextField
            {...common}
            label={label}
            description={description}
            inputMode="decimal"
            autoComplete="off"
          />
        );
      case "date":
        return (
          <DateField {...common} label={label} description={description} />
        );
      case "yes_no":
        return (
          <ChoiceField
            id={id}
            legend={label}
            value={value as "yes" | "no" | ""}
            onChange={common.onChange}
            choices={YES_NO}
            error={common.error}
          />
        );
      case "choice":
        return field.options.length > MAX_RADIOS ? (
          <SelectField
            {...common}
            label={label}
            description={description}
            options={field.options.map((option) => ({
              value: option,
              label: option,
            }))}
          />
        ) : (
          <ChoiceField
            id={id}
            legend={label}
            // The index stands for the option, so any text is safe in an id.
            value={value === "" ? "" : String(field.options.indexOf(value))}
            onChange={(index) =>
              setAnswer(field, field.options[Number(index)] ?? "")
            }
            choices={field.options.map((option, index) => ({
              value: String(index),
              label: option,
            }))}
            error={common.error}
          />
        );
    }
  }

  const alert =
    form.formError ??
    (hasErrors
      ? lastIntent === "submit"
        ? "Some details are missing. They're marked below."
        : "Some details need fixing. They're marked below."
      : null);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit(draftToBody(draft, fields));
      }}
    >
      <WriteControls className="flex max-w-3xl flex-col gap-8">
        <FormAlert>{alert}</FormAlert>

        <section aria-labelledby="student-heading" className="space-y-4">
          <h2 id="student-heading" className="text-[15px] font-semibold">
            Student
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              id="student_name"
              label={labelFor("Student name", true)}
              value={draft.student_name}
              onChange={(value) => setBasic("student_name", value)}
              error={error("student_name")}
              autoComplete="off"
              maxLength={120}
            />
            <DateField
              id="date_of_birth"
              label={labelFor("Date of birth", true)}
              value={draft.date_of_birth}
              onChange={(value) => setBasic("date_of_birth", value)}
              error={error("date_of_birth")}
              max={todayIso(timeZone)}
            />
          </div>
        </section>

        <section aria-labelledby="guardian-heading" className="space-y-4">
          <h2 id="guardian-heading" className="text-[15px] font-semibold">
            Parent or guardian
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              id="guardian_name"
              label={labelFor("Guardian name", true)}
              value={draft.guardian_name}
              onChange={(value) => setBasic("guardian_name", value)}
              error={error("guardian_name")}
              autoComplete="name"
              maxLength={120}
            />
            <TextField
              id="guardian_phone"
              type="tel"
              label={labelFor("Guardian phone", true)}
              value={draft.guardian_phone}
              onChange={(value) => setBasic("guardian_phone", value)}
              error={error("guardian_phone")}
              autoComplete="tel"
              maxLength={30}
            />
            <div className="sm:col-span-2">
              <TextAreaField
                id="address"
                label={labelFor("Address", true)}
                value={draft.address}
                onChange={(value) => setBasic("address", value)}
                error={error("address")}
                maxLength={300}
              />
            </div>
          </div>
        </section>

        {fields.length > 0 ? (
          <section aria-labelledby="questions-heading" className="space-y-4">
            <h2 id="questions-heading" className="text-[15px] font-semibold">
              Questions
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {fields.map((field) => (
                <div
                  key={field.id}
                  className={
                    field.kind === "long_text" ? "sm:col-span-2" : undefined
                  }
                >
                  {renderQuestion(field)}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {application.documents.length > 0 ? (
          <div className="max-w-3xl">
            <DocumentsSection
              applicationId={application.id}
              documents={application.documents}
              error={(id) => form.fieldErrors[`documents.${id}`]}
              onUploaded={(id) => form.clearFieldError(`documents.${id}`)}
            />
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              variant="outline"
              disabled={!dirty}
              pending={form.pending && lastIntent === "save"}
              onClick={() => press("save")}
            >
              Save draft
            </Button>
            <Button
              type="submit"
              pending={form.pending && lastIntent === "submit"}
              disabled={form.pending && lastIntent === "save"}
              onClick={() => press("submit")}
            >
              Submit application
            </Button>
          </div>
          <p className="text-[13px] text-muted-foreground">
            Submit by {closesOn}. Once submitted, it can&apos;t be changed.
          </p>
        </div>
      </WriteControls>
    </form>
  );
}
