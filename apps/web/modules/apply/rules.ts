import {
  DOCUMENT_CONTENT_TYPES,
  MAX_DOCUMENT_BYTES,
  type ApplicationDetail,
  type ApplicationEvent,
  type ApplicationStatus,
  type PublicField,
  type SaveApplicationBody,
} from "@repo/types";

export const APPLICATION_STATUS_LABEL: Record<
  ApplicationStatus,
  { label: string; tone: "neutral" | "now" | "ok" | "warn" }
> = {
  draft: { label: "Draft", tone: "neutral" },
  submitted: { label: "Submitted", tone: "now" },
  shortlisted: { label: "Shortlisted", tone: "now" },
  waitlisted: { label: "Waitlisted", tone: "warn" },
  accepted: { label: "Accepted", tone: "ok" },
  rejected: { label: "Not accepted", tone: "neutral" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};

/** What a status means for the applicant, for the top of the detail page. */
export const APPLICATION_STATUS_TEXT: Record<ApplicationStatus, string> = {
  draft: "Not submitted yet.",
  submitted: "The school is reviewing it.",
  shortlisted: "You're on the shortlist. The school will be in touch.",
  waitlisted: "You're on the waiting list.",
  accepted: "Accepted. The school will be in touch about the next steps.",
  rejected: "The school couldn't offer a place this time.",
  withdrawn: "You withdrew this application.",
};

/** The history's wording for each step. */
export const EVENT_LABEL: Record<ApplicationEvent["action"], string> = {
  submitted: "Submitted",
  shortlisted: "Shortlisted",
  waitlisted: "Waitlisted",
  accepted: "Accepted",
  rejected: "Not accepted",
  withdrawn: "Withdrawn",
};

/** The basics every application asks for, by the name the API uses. */
export const BASIC_KEYS = [
  "student_name",
  "date_of_birth",
  "guardian_name",
  "guardian_phone",
  "address",
] as const;

/**
 * An application as it is edited. Every answer is held as text: a number as
 * typed, a date as ISO, a choice as the option, yes/no as "yes", "no" or "".
 */
export type ApplicationDraft = {
  student_name: string;
  date_of_birth: string;
  guardian_name: string;
  guardian_phone: string;
  address: string;
  answers: Record<string, string>;
};

function answerToText(value: string | number | boolean | undefined): string {
  if (value === undefined) return "";
  if (typeof value === "boolean") return value ? "yes" : "no";
  return String(value);
}

/** The saved application as a draft to edit. */
export function draftFromApplication(
  detail: Pick<
    ApplicationDetail,
    | "student_name"
    | "date_of_birth"
    | "guardian_name"
    | "guardian_phone"
    | "address"
    | "answers"
    | "fields"
  >,
): ApplicationDraft {
  const answers: Record<string, string> = {};
  for (const field of detail.fields) {
    const text = answerToText(detail.answers[field.id]);
    if (text !== "") answers[field.id] = text;
  }
  return {
    student_name: detail.student_name ?? "",
    date_of_birth: detail.date_of_birth ?? "",
    guardian_name: detail.guardian_name ?? "",
    guardian_phone: detail.guardian_phone ?? "",
    address: detail.address ?? "",
    answers,
  };
}

/**
 * The body to save: the details trimmed, and an answer for each question that
 * has one. A blank answer is left out, which clears it. A number that isn't
 * one is sent as typed so the API says what's wrong with it.
 */
export function draftToBody(
  draft: ApplicationDraft,
  fields: readonly PublicField[],
): SaveApplicationBody {
  const answers: Record<string, string | number | boolean> = {};
  for (const field of fields) {
    const text = (draft.answers[field.id] ?? "").trim();
    if (text === "") continue;
    if (field.kind === "number") {
      const number = Number(text);
      answers[field.id] = Number.isFinite(number) ? number : text;
    } else if (field.kind === "yes_no") {
      if (text === "yes") answers[field.id] = true;
      else if (text === "no") answers[field.id] = false;
    } else {
      answers[field.id] = text;
    }
  }
  return {
    student_name: draft.student_name.trim(),
    // Left out when there's none, which clears it: the API takes no "".
    date_of_birth: draft.date_of_birth || undefined,
    guardian_name: draft.guardian_name.trim(),
    guardian_phone: draft.guardian_phone.trim(),
    address: draft.address.trim(),
    answers,
  };
}

/** Whether the draft differs from what was saved. */
export function isDirty(
  saved: ApplicationDraft,
  draft: ApplicationDraft,
  fields: readonly PublicField[],
): boolean {
  return (
    JSON.stringify(draftToBody(saved, fields)) !==
    JSON.stringify(draftToBody(draft, fields))
  );
}

/**
 * An answer as text for the read-only view; "" when unanswered. A date comes
 * back as ISO, for the view to show in the school's calendar.
 */
export function answerText(
  field: Pick<PublicField, "kind">,
  value: string | number | boolean | null | undefined,
): string {
  if (value === undefined || value === null || value === "") return "";
  if (field.kind === "yes_no") {
    if (typeof value === "boolean") return value ? "Yes" : "No";
    return value === "yes" ? "Yes" : value === "no" ? "No" : "";
  }
  return String(value);
}

/** What the file picker offers: by extension, since some browsers give no type. */
export const DOCUMENT_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";

const DOCUMENT_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png", ".webp"];

/** A file's size for people: "820 B", "48 KB", "1.2 MB". */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * A quick check of a chosen file before it is sent, so an obvious mistake
 * doesn't cost an upload. The server checks the content again; this only
 * goes by size, type and name.
 */
export function checkDocumentFile(file: {
  size: number;
  type: string;
  name: string;
}): string | null {
  if (file.size === 0) return "The file is empty";
  if (file.size > MAX_DOCUMENT_BYTES) return "The file is over 5 MB";
  const name = file.name.toLowerCase();
  const knownType = (DOCUMENT_CONTENT_TYPES as readonly string[]).includes(
    file.type,
  );
  const knownName = DOCUMENT_EXTENSIONS.some((ext) => name.endsWith(ext));
  // Some browsers give no type, so the name decides then.
  const ok = file.type === "" ? knownName : knownType || knownName;
  return ok ? null : "Upload a PDF, JPEG, PNG or WebP file";
}
