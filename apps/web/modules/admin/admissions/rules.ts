import type {
  AdmissionRoundDetail,
  FieldKind,
  RoundState,
  SetRoundFormBody,
} from "@repo/types";

export const MAX_FIELDS = 30;
export const MAX_DOCUMENTS = 15;

export const FIELD_KINDS: { value: FieldKind; label: string }[] = [
  { value: "text", label: "Short text" },
  { value: "long_text", label: "Long text" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "choice", label: "Choice" },
  { value: "yes_no", label: "Yes or no" },
];

export const STATE_LABEL: Record<
  RoundState,
  { label: string; tone: "neutral" | "now" | "ok" }
> = {
  draft: { label: "Draft", tone: "neutral" },
  upcoming: { label: "Upcoming", tone: "now" },
  open: { label: "Open", tone: "ok" },
  closed: { label: "Closed", tone: "neutral" },
};

/**
 * A question as it is edited. key is only for React (an existing question
 * keeps its id); the choices are one text with a choice per line.
 */
export type FieldDraft = {
  key: string;
  id?: string;
  label: string;
  help: string;
  kind: FieldKind;
  options: string;
  required: boolean;
};

export type DocumentDraft = {
  key: string;
  id?: string;
  name: string;
  help: string;
  required: boolean;
};

export type FormDraft = { fields: FieldDraft[]; documents: DocumentDraft[] };

/** The saved form as a draft, in its saved order. */
export function draftFromRound(
  round: Pick<AdmissionRoundDetail, "fields" | "documents">,
): FormDraft {
  return {
    fields: [...round.fields]
      .sort((a, b) => a.position - b.position)
      .map((field) => ({
        key: field.id,
        id: field.id,
        label: field.label,
        help: field.help ?? "",
        kind: field.kind,
        options: field.options.join("\n"),
        required: field.required,
      })),
    documents: [...round.documents]
      .sort((a, b) => a.position - b.position)
      .map((document) => ({
        key: document.id,
        id: document.id,
        name: document.name,
        help: document.help ?? "",
        required: document.required,
      })),
  };
}

export const newFieldDraft = (key: string): FieldDraft => ({
  key,
  label: "",
  help: "",
  kind: "text",
  options: "",
  required: false,
});

/** A document is asked for by default: leaving it out is the exception. */
export const newDocumentDraft = (key: string): DocumentDraft => ({
  key,
  name: "",
  help: "",
  required: true,
});

/** The choices typed one per line; blank lines don't count. */
export function parseOptions(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

const optionalText = (text: string) => text.trim() || undefined;

/**
 * What the API takes: ids kept so edits stay in place, blank help left out,
 * and choices sent for the choice kind alone (the others would be refused).
 */
export function draftToBody(draft: FormDraft): SetRoundFormBody {
  return {
    fields: draft.fields.map((field) => ({
      id: field.id,
      label: field.label.trim(),
      help: optionalText(field.help),
      kind: field.kind,
      options:
        field.kind === "choice" ? parseOptions(field.options) : undefined,
      required: field.required,
    })),
    documents: draft.documents.map((document) => ({
      id: document.id,
      name: document.name.trim(),
      help: optionalText(document.help),
      required: document.required,
    })),
  };
}

/** What identifies the saved form: the editor starts over when it changes. */
export const formKey = (
  round: Pick<AdmissionRoundDetail, "fields" | "documents">,
) => JSON.stringify(draftToBody(draftFromRound(round)));

/** Whether the draft would change the saved form if it were saved. */
export function isDirty(saved: FormDraft, draft: FormDraft): boolean {
  return (
    JSON.stringify(draftToBody(saved)) !== JSON.stringify(draftToBody(draft))
  );
}

/** A list with the item at index moved by offset; the same list at an end. */
export function moveItem<T>(list: readonly T[], index: number, offset: -1 | 1) {
  const target = index + offset;
  if (target < 0 || target >= list.length) return [...list];
  const next = [...list];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

/**
 * An error's path as "fields.1.label", whether it came from the API
 * ("fields[1].label") or from the schema (["fields", 1, "label"]). An error
 * on one choice ("fields.1.options.2") belongs to the question's choices box.
 */
export function errorKey(path: string | readonly PropertyKey[]): string {
  const parts = (
    typeof path === "string"
      ? path.replace(/\[(\d+)\]/g, ".$1").split(".")
      : path.map(String)
  ).filter(Boolean);
  const row =
    /^(fields|documents)$/.test(parts[0] ?? "") && /^\d+$/.test(parts[1] ?? "");
  return (row ? parts.slice(0, 3) : parts).join(".");
}

/** The API's spelling of an errorKey, for clearing the message it sent. */
export const apiErrorKey = (key: string) =>
  key.replace(/\.(\d+)(?=\.|$)/g, "[$1]");

/** Messages by errorKey, the first for each path. */
export function keyErrors(
  errors: ReadonlyArray<{
    path: string | readonly PropertyKey[];
    message: string;
  }>,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const { path, message } of errors) {
    const key = errorKey(path);
    if (key && !result[key]) result[key] = message;
  }
  return result;
}

const ROW_ERROR = /^(fields|documents)\.\d+\.\w+$/;

/**
 * The messages that don't belong to one row's input (too many questions, or
 * a struct-tag error without its index), for the top of the form.
 */
export function generalErrors(errors: Record<string, string>): string[] {
  return Object.entries(errors)
    .filter(([key]) => !ROW_ERROR.test(key))
    .map(([, message]) => message);
}

/** The review queue's address for a round, a status and a page (all optional). */
export function applicationsHref(
  roundId?: string,
  status?: string,
  page = 1,
): string {
  const params = new URLSearchParams();
  if (roundId) params.set("round", roundId);
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query
    ? `/admin/admissions/applications?${query}`
    : "/admin/admissions/applications";
}
