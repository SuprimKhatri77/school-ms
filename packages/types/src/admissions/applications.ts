import { z } from "zod";
import { DateSchema, okResponse } from "../academics/common";
import {
  PublicDocumentSchema,
  PublicFieldSchema,
  RoundStateSchema,
} from "./rounds";

/**
 * draft -> submitted -> shortlisted / waitlisted -> accepted / rejected;
 * withdrawn by the applicant before a decision.
 */
export const ApplicationStatusSchema = z.enum([
  "draft",
  "submitted",
  "shortlisted",
  "waitlisted",
  "accepted",
  "rejected",
  "withdrawn",
]);
export type ApplicationStatus = z.infer<typeof ApplicationStatusSchema>;

const NameSchema = z.object({ name: z.string() });

/** The round an application is to, by names, with its state today. */
export const ApplicantRoundSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  program: NameSchema,
  level: NameSchema,
  year: NameSchema,
  term: NameSchema.nullable(),
  opens_on: DateSchema,
  closes_on: DateSchema,
  state: RoundStateSchema,
});
export type ApplicantRound = z.infer<typeof ApplicantRoundSchema>;

/** One of the caller's applications in their list. */
export const ApplicationSummarySchema = z.object({
  id: z.uuid(),
  status: ApplicationStatusSchema,
  round: ApplicantRoundSchema,
  student_name: z.string().nullable(),
  submitted_at: z.iso.datetime({ offset: true }).nullable(),
  decided_at: z.iso.datetime({ offset: true }).nullable(),
  updated_at: z.iso.datetime({ offset: true }),
});
export type ApplicationSummary = z.infer<typeof ApplicationSummarySchema>;

/** A step of an application. Staff notes are never included. */
export const ApplicationEventSchema = z.object({
  action: z.enum([
    "submitted",
    "shortlisted",
    "waitlisted",
    "accepted",
    "rejected",
    "withdrawn",
  ]),
  created_at: z.iso.datetime({ offset: true }),
});
export type ApplicationEvent = z.infer<typeof ApplicationEventSchema>;

/** The value of one answer; null means unanswered. */
export const AnswerValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);
export type AnswerValue = z.infer<typeof AnswerValueSchema>;

/** The largest file an applicant can upload: 5 MB. */
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

/**
 * The formats an applicant can upload. The server checks the file's content,
 * not its name or the type the browser gives.
 */
export const DOCUMENT_CONTENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const DocumentContentTypeSchema = z.enum(DOCUMENT_CONTENT_TYPES);
export type DocumentContentType = z.infer<typeof DocumentContentTypeSchema>;

/**
 * A file uploaded for one of the round's documents. file_name is the name it
 * was uploaded with, made safe (no folders or control characters, an
 * extension that fits the content).
 */
export const ApplicationFileSchema = z.object({
  file_name: z.string(),
  content_type: DocumentContentTypeSchema,
  size_bytes: z.number().int().positive(),
  uploaded_at: z.iso.datetime({ offset: true }),
});
export type ApplicationFile = z.infer<typeof ApplicationFileSchema>;

/** A document the round asks for, with the file uploaded for it, if any. */
export const ApplicationDocumentSchema = PublicDocumentSchema.extend({
  file: ApplicationFileSchema.nullable(),
});
export type ApplicationDocument = z.infer<typeof ApplicationDocumentSchema>;

/**
 * An application with everything the form needs. answers are keyed by field
 * id and hold only answers that still fit their question. editable: a draft
 * of a round that is open today. withdrawable: waiting for a decision.
 */
export const ApplicationDetailSchema = ApplicationSummarySchema.extend({
  date_of_birth: DateSchema.nullable(),
  guardian_name: z.string().nullable(),
  guardian_phone: z.string().nullable(),
  address: z.string().nullable(),
  answers: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  fields: z.array(PublicFieldSchema),
  documents: z.array(ApplicationDocumentSchema),
  editable: z.boolean(),
  withdrawable: z.boolean(),
  events: z.array(ApplicationEventSchema),
});
export type ApplicationDetail = z.infer<typeof ApplicationDetailSchema>;

const todayUtc = () => new Date().toISOString().slice(0, 10);

/**
 * Save a draft. The details and answers sent replace what was saved, and
 * what is left out is cleared. Answers are keyed by field id; null or "" is
 * unanswered. Each answer must fit its question, which only the server knows
 * (text up to 200 characters, long text 2000, a number up to 1e9, a date as
 * YYYY-MM-DD, one of a choice question's options exactly, true or false for
 * yes/no). Required answers are checked on submit, not here.
 */
export const SaveApplicationBodySchema = z.object({
  student_name: z.string().trim().max(120).optional(),
  // Left out when there's none: "" isn't a date.
  date_of_birth: DateSchema.refine((date) => date <= todayUtc(), {
    message: "The date of birth can't be in the future",
  }).optional(),
  guardian_name: z.string().trim().max(120).optional(),
  guardian_phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9 +\-()]*$/, "Use digits, spaces, + - ( ) only")
    .optional(),
  address: z.string().trim().max(300).optional(),
  answers: z
    .record(z.uuid(), AnswerValueSchema)
    .refine((answers) => Object.keys(answers).length <= 100, {
      message: "Too many answers",
    }),
});
export type SaveApplicationBody = z.infer<typeof SaveApplicationBodySchema>;

export const ApplicationListResponseSchema = okResponse(
  z.array(ApplicationSummarySchema),
);
export type ApplicationListResponse = z.infer<
  typeof ApplicationListResponseSchema
>;

export const ApplicationDetailResponseSchema = okResponse(
  ApplicationDetailSchema,
);
export type ApplicationDetailResponse = z.infer<
  typeof ApplicationDetailResponseSchema
>;

/** A link to an uploaded file. It stops working at expires_at, minutes away. */
export const DocumentLinkSchema = z.object({
  url: z.url(),
  expires_at: z.iso.datetime({ offset: true }),
});
export type DocumentLink = z.infer<typeof DocumentLinkSchema>;

export const DocumentLinkResponseSchema = okResponse(DocumentLinkSchema);
export type DocumentLinkResponse = z.infer<typeof DocumentLinkResponseSchema>;
