import { z } from "zod";
import { DateSchema, okResponse, pagedResponse } from "../academics/common";
import { RefSchema } from "../academics/sections";
import {
  ApplicationDocumentSchema,
  ApplicationStatusSchema,
} from "./applications";
import { PublicFieldSchema } from "./rounds";

/** Staff review: the queue, one application and the decisions. */

/** The statuses staff see; drafts stay the applicant's own. */
export const StaffApplicationStatusSchema = ApplicationStatusSchema.exclude([
  "draft",
]);
export type StaffApplicationStatus = z.infer<
  typeof StaffApplicationStatusSchema
>;

/** Who applied, by name and email. */
export const StaffApplicantSchema = z.object({
  name: z.string(),
  email: z.string(),
});
export type StaffApplicant = z.infer<typeof StaffApplicantSchema>;

/** One row of the review queue. */
export const StaffApplicationSummarySchema = z.object({
  id: z.uuid(),
  status: StaffApplicationStatusSchema,
  student_name: z.string().nullable(),
  applicant: StaffApplicantSchema,
  round: RefSchema,
  submitted_at: z.iso.datetime({ offset: true }).nullable(),
  decided_at: z.iso.datetime({ offset: true }).nullable(),
});
export type StaffApplicationSummary = z.infer<
  typeof StaffApplicationSummarySchema
>;

/**
 * The round of an application, with the IDs that find its sections and how
 * many of its seats are taken (seats null: no limit).
 */
export const StaffApplicationRoundSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  program: RefSchema,
  level: RefSchema,
  year: RefSchema,
  term: RefSchema.nullable(),
  seats: z.number().int().nullable(),
  accepted: z.number().int(),
});
export type StaffApplicationRound = z.infer<typeof StaffApplicationRoundSchema>;

/** A step or a staff note; actor_name is null once that account is gone. */
export const StaffApplicationEventSchema = z.object({
  action: z.enum([
    "submitted",
    "shortlisted",
    "waitlisted",
    "accepted",
    "rejected",
    "withdrawn",
    "note",
  ]),
  note: z.string().nullable(),
  actor_name: z.string().nullable(),
  created_at: z.iso.datetime({ offset: true }),
});
export type StaffApplicationEvent = z.infer<typeof StaffApplicationEventSchema>;

/** The enrollment accepting created, while it exists. */
export const StaffApplicationEnrollmentSchema = z.object({
  id: z.uuid(),
  section: RefSchema,
});

/** A decision staff can make. accepted goes through its own endpoint. */
export const ApplicationDecisionSchema = z.enum([
  "shortlisted",
  "waitlisted",
  "rejected",
  "accepted",
]);
export type ApplicationDecision = z.infer<typeof ApplicationDecisionSchema>;

/**
 * A submitted application for staff: answers keyed by field id, documents
 * with their files, every step and note, and the decisions open to it now.
 */
export const StaffApplicationDetailSchema = z.object({
  id: z.uuid(),
  status: StaffApplicationStatusSchema,
  student_name: z.string().nullable(),
  date_of_birth: DateSchema.nullable(),
  guardian_name: z.string().nullable(),
  guardian_phone: z.string().nullable(),
  address: z.string().nullable(),
  answers: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  fields: z.array(PublicFieldSchema),
  documents: z.array(ApplicationDocumentSchema),
  submitted_at: z.iso.datetime({ offset: true }).nullable(),
  decided_at: z.iso.datetime({ offset: true }).nullable(),
  updated_at: z.iso.datetime({ offset: true }),
  applicant: StaffApplicantSchema,
  round: StaffApplicationRoundSchema,
  events: z.array(StaffApplicationEventSchema),
  enrollment: StaffApplicationEnrollmentSchema.nullable(),
  decisions: z.array(ApplicationDecisionSchema),
});
export type StaffApplicationDetail = z.infer<
  typeof StaffApplicationDetailSchema
>;

/** A note for staff; applicants never see notes. */
const NoteSchema = z
  .string()
  .trim()
  .max(2000, "Keep the note under 2000 characters");

export const AddApplicationNoteBodySchema = z.object({
  note: NoteSchema.min(1, "Write a note"),
});
export type AddApplicationNoteBody = z.infer<
  typeof AddApplicationNoteBodySchema
>;

/** Shortlist, waitlist or reject, with an optional note for staff. */
export const DecideApplicationBodySchema = z.object({
  decision: z.enum(["shortlisted", "waitlisted", "rejected"]),
  note: NoteSchema.optional(),
});
export type DecideApplicationBody = z.infer<typeof DecideApplicationBodySchema>;

/**
 * Accept into a section of the round's level, year and term: the account
 * becomes a student enrolled there.
 */
export const AcceptApplicationBodySchema = z.object({
  section_id: z.uuid("Choose a section"),
  roll_number: z.string().trim().max(20).optional(),
  note: NoteSchema.optional(),
});
export type AcceptApplicationBody = z.infer<typeof AcceptApplicationBodySchema>;

export const StaffApplicationListResponseSchema = pagedResponse(
  StaffApplicationSummarySchema,
);
export type StaffApplicationListResponse = z.infer<
  typeof StaffApplicationListResponseSchema
>;

export const StaffApplicationDetailResponseSchema = okResponse(
  StaffApplicationDetailSchema,
);
export type StaffApplicationDetailResponse = z.infer<
  typeof StaffApplicationDetailResponseSchema
>;
