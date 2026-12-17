"use client";

import {
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
  XIcon,
} from "@phosphor-icons/react";
import { putApiV1AdminAdmissionRoundsByIdForm } from "@repo/api-client";
import {
  SetRoundFormBodySchema,
  type AdmissionRoundDetail,
  type FieldKind,
} from "@repo/types";
import { useRef, useState } from "react";
import { CheckboxField } from "@/components/form/checkbox-field";
import { FormAlert } from "@/components/form/form-alert";
import { SelectField } from "@/components/form/select-field";
import { TextAreaField } from "@/components/form/text-area-field";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import { Hint } from "@/components/ui/hint";
import { apiClient } from "@/lib/api/client";
import { useApiForm } from "@/lib/forms/use-api-action";
import {
  apiErrorKey,
  draftFromRound,
  draftToBody,
  FIELD_KINDS,
  generalErrors,
  isDirty,
  keyErrors,
  MAX_DOCUMENTS,
  MAX_FIELDS,
  moveItem,
  newDocumentDraft,
  newFieldDraft,
  type DocumentDraft,
  type FieldDraft,
  type FormDraft,
} from "../rules";

/**
 * The extra questions and documents of a round's form, edited as one draft
 * and saved together. Existing items keep their ids so answers stay attached.
 */
export function RoundFormEditor({ round }: { round: AdmissionRoundDetail }) {
  const locked = round.form_locked;
  const saved = draftFromRound(round);
  const [draft, setDraft] = useState<FormDraft>(saved);
  // Errors the schema finds before asking the API, by path ("fields.1.label").
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const nextKey = useRef(0);

  const form = useApiForm(SetRoundFormBodySchema, async (body) => {
    const { data } = await putApiV1AdminAdmissionRoundsByIdForm({
      client: apiClient,
      path: { id: round.id },
      body,
      throwOnError: true,
    });
    return data.message;
  });

  const errors = {
    ...keyErrors(
      Object.entries(form.fieldErrors).map(([path, message]) => ({
        path,
        message,
      })),
    ),
    ...localErrors,
  };
  const dirty = isDirty(saved, draft);
  const newKey = () => `new-${++nextKey.current}`;

  /** Rows shift when one moves or goes, so what was said about them is stale. */
  function clearErrors() {
    form.reset();
    setLocalErrors({});
  }

  function clearError(key: string) {
    form.clearFieldError(apiErrorKey(key));
    setLocalErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function editField(index: number, change: Partial<FieldDraft>) {
    setDraft((current) => ({
      ...current,
      fields: current.fields.map((field, i) =>
        i === index ? { ...field, ...change } : field,
      ),
    }));
    for (const prop of Object.keys(change))
      clearError(`fields.${index}.${prop}`);
    // A different kind changes what its choices need.
    if ("kind" in change) clearError(`fields.${index}.options`);
  }

  function editDocument(index: number, change: Partial<DocumentDraft>) {
    setDraft((current) => ({
      ...current,
      documents: current.documents.map((document, i) =>
        i === index ? { ...document, ...change } : document,
      ),
    }));
    for (const prop of Object.keys(change)) {
      clearError(`documents.${index}.${prop}`);
    }
  }

  function save() {
    const body = draftToBody(draft);
    const parsed = SetRoundFormBodySchema.safeParse(body);
    if (!parsed.success) {
      form.reset();
      setLocalErrors(keyErrors(parsed.error.issues));
      return;
    }
    setLocalErrors({});
    form.handleSubmit(body);
  }

  const general = form.formError ?? generalErrors(errors).join(" ");

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (!locked) save();
      }}
    >
      {locked ? (
        <p className="rounded-md border border-border bg-tint px-3 py-2 text-[13px] text-muted-foreground">
          Someone has applied, so the form can&apos;t change any more.
        </p>
      ) : null}
      <FormAlert>{general}</FormAlert>

      <section aria-labelledby="questions-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="questions-heading" className="text-sm font-semibold">
            Questions
            <span className="ml-2 font-normal text-muted-foreground tabular-nums">
              {draft.fields.length} of {MAX_FIELDS}
            </span>
          </h3>
        </div>
        {draft.fields.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No extra questions yet.
          </p>
        ) : (
          <ol className="space-y-3">
            {draft.fields.map((field, index) => (
              <li
                key={field.key}
                className="space-y-4 rounded-lg border border-border p-3"
              >
                <RowHeader
                  title={`Question ${index + 1}`}
                  noun="question"
                  index={index}
                  count={draft.fields.length}
                  locked={locked}
                  onMove={(offset) => {
                    setDraft((current) => ({
                      ...current,
                      fields: moveItem(current.fields, index, offset),
                    }));
                    clearErrors();
                  }}
                  onRemove={() => {
                    setDraft((current) => ({
                      ...current,
                      fields: current.fields.filter((_, i) => i !== index),
                    }));
                    clearErrors();
                  }}
                />
                <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_12rem]">
                  <TextField
                    id={`question-${field.key}-label`}
                    label="Question"
                    value={field.label}
                    onChange={(value) => editField(index, { label: value })}
                    error={errors[`fields.${index}.label`]}
                    maxLength={120}
                    disabled={locked}
                  />
                  <SelectField
                    id={`question-${field.key}-kind`}
                    label="Answer type"
                    value={field.kind}
                    onChange={(value) =>
                      editField(index, { kind: value as FieldKind })
                    }
                    options={FIELD_KINDS}
                    error={errors[`fields.${index}.kind`]}
                    disabled={locked}
                  />
                </div>
                {field.kind === "choice" ? (
                  <TextAreaField
                    id={`question-${field.key}-options`}
                    label="Choices"
                    value={field.options}
                    onChange={(value) => editField(index, { options: value })}
                    error={errors[`fields.${index}.options`]}
                    description="One choice per line."
                    disabled={locked}
                  />
                ) : null}
                <TextField
                  id={`question-${field.key}-help`}
                  label="Help text"
                  value={field.help}
                  onChange={(value) => editField(index, { help: value })}
                  error={errors[`fields.${index}.help`]}
                  description="Shown under the question. Optional."
                  maxLength={300}
                  disabled={locked}
                />
                <CheckboxField
                  id={`question-${field.key}-required`}
                  label="Required"
                  checked={field.required}
                  onChange={(checked) =>
                    editField(index, { required: checked })
                  }
                  disabled={locked}
                />
              </li>
            ))}
          </ol>
        )}
        {locked ? null : (
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={draft.fields.length >= MAX_FIELDS}
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  fields: [...current.fields, newFieldDraft(newKey())],
                }))
              }
            >
              <PlusIcon weight="bold" />
              Add question
            </Button>
            {draft.fields.length >= MAX_FIELDS ? (
              <p className="text-[12.5px] text-muted-foreground">
                {MAX_FIELDS} is the most.
              </p>
            ) : null}
          </div>
        )}
      </section>

      <section aria-labelledby="documents-heading" className="space-y-3">
        <h3 id="documents-heading" className="text-sm font-semibold">
          Documents
          <span className="ml-2 font-normal text-muted-foreground tabular-nums">
            {draft.documents.length} of {MAX_DOCUMENTS}
          </span>
        </h3>
        {draft.documents.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No documents asked for yet.
          </p>
        ) : (
          <ol className="space-y-3">
            {draft.documents.map((document, index) => (
              <li
                key={document.key}
                className="space-y-4 rounded-lg border border-border p-3"
              >
                <RowHeader
                  title={`Document ${index + 1}`}
                  noun="document"
                  index={index}
                  count={draft.documents.length}
                  locked={locked}
                  onMove={(offset) => {
                    setDraft((current) => ({
                      ...current,
                      documents: moveItem(current.documents, index, offset),
                    }));
                    clearErrors();
                  }}
                  onRemove={() => {
                    setDraft((current) => ({
                      ...current,
                      documents: current.documents.filter(
                        (_, i) => i !== index,
                      ),
                    }));
                    clearErrors();
                  }}
                />
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField
                    id={`document-${document.key}-name`}
                    label="Document"
                    value={document.name}
                    onChange={(value) => editDocument(index, { name: value })}
                    error={errors[`documents.${index}.name`]}
                    description="Such as Birth certificate."
                    maxLength={120}
                    disabled={locked}
                  />
                  <TextField
                    id={`document-${document.key}-help`}
                    label="Help text"
                    value={document.help}
                    onChange={(value) => editDocument(index, { help: value })}
                    error={errors[`documents.${index}.help`]}
                    description="Optional."
                    maxLength={300}
                    disabled={locked}
                  />
                </div>
                <CheckboxField
                  id={`document-${document.key}-required`}
                  label="Required"
                  checked={document.required}
                  onChange={(checked) =>
                    editDocument(index, { required: checked })
                  }
                  disabled={locked}
                />
              </li>
            ))}
          </ol>
        )}
        {locked ? null : (
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={draft.documents.length >= MAX_DOCUMENTS}
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  documents: [...current.documents, newDocumentDraft(newKey())],
                }))
              }
            >
              <PlusIcon weight="bold" />
              Add document
            </Button>
            {draft.documents.length >= MAX_DOCUMENTS ? (
              <p className="text-[12.5px] text-muted-foreground">
                {MAX_DOCUMENTS} is the most.
              </p>
            ) : null}
          </div>
        )}
      </section>

      {locked ? null : (
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <Button type="submit" pending={form.pending} disabled={!dirty}>
            Save form
          </Button>
          {dirty ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={form.pending}
                onClick={() => {
                  setDraft(saved);
                  clearErrors();
                }}
              >
                Discard
              </Button>
              <p role="status" className="text-[13px] text-muted-foreground">
                Unsaved changes
              </p>
            </>
          ) : null}
        </div>
      )}
    </form>
  );
}

/** A row's number and its move and remove buttons. */
function RowHeader({
  title,
  noun,
  index,
  count,
  locked,
  onMove,
  onRemove,
}: {
  title: string;
  noun: string;
  index: number;
  count: number;
  locked: boolean;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h4 className="text-[13px] font-medium text-muted-foreground">{title}</h4>
      {locked ? null : (
        <div className="flex gap-0.5">
          <Hint label="Move up">
            <Button
              type="button"
              variant="ghost"
              size="action"
              aria-label={`Move ${noun} ${index + 1} up`}
              disabled={index === 0}
              onClick={() => onMove(-1)}
            >
              <ArrowUpIcon aria-hidden />
            </Button>
          </Hint>
          <Hint label="Move down">
            <Button
              type="button"
              variant="ghost"
              size="action"
              aria-label={`Move ${noun} ${index + 1} down`}
              disabled={index === count - 1}
              onClick={() => onMove(1)}
            >
              <ArrowDownIcon aria-hidden />
            </Button>
          </Hint>
          <Hint label="Remove">
            <Button
              type="button"
              variant="ghost"
              size="action"
              aria-label={`Remove ${noun} ${index + 1}`}
              onClick={onRemove}
            >
              <XIcon aria-hidden />
            </Button>
          </Hint>
        </div>
      )}
    </div>
  );
}
