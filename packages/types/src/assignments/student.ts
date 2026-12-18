import { z } from "zod";
import { okResponse } from "../academics/common";
import { AssignmentFileSchema, LatePolicySchema } from "./teacher";

const InstantSchema = z.iso.datetime({ offset: true });

/**
 * When work can be handed in, now: open until the due time, late while late
 * work is still taken, closed after that.
 */
export const WorkWindowSchema = z.enum(["open", "late", "closed"]);
export type WorkWindow = z.infer<typeof WorkWindowSchema>;

/**
 * Where the student's work is. none: not started. draft: saved, not handed
 * in. submitted: handed in (and being marked, until returned). returned: the
 * teacher returned the grade.
 */
export const SubmissionStatusSchema = z.enum([
  "none",
  "draft",
  "submitted",
  "returned",
]);
export type SubmissionStatus = z.infer<typeof SubmissionStatusSchema>;

/** The course an assignment is set for, as a student sees it. */
export const StudentAssignmentCourseSchema = z.object({
  id: z.uuid(),
  subject: z.object({ code: z.string(), name: z.string() }),
});

/** The rules of an assignment that say when and how it is marked. */
const AssignmentTermsSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  course: StudentAssignmentCourseSchema,
  due_at: InstantSchema,
  /** Null when the work isn't scored (feedback only). */
  points: z.number().int().nullable(),
  late_policy: LatePolicySchema,
  late_penalty_percent: z.number().int().nullable(),
  late_until: InstantSchema.nullable(),
  window: WorkWindowSchema,
});

/**
 * A returned grade. final_score is the score after the late penalty (the same
 * as score when there is none); both are null for an unscored assignment.
 */
export const ReturnedGradeSchema = z.object({
  score: z.number().nullable(),
  final_score: z.number().nullable(),
  feedback: z.string(),
  returned_at: InstantSchema,
});
export type ReturnedGrade = z.infer<typeof ReturnedGradeSchema>;

/** One of the student's assignments in their list. */
export const StudentAssignmentSummarySchema = AssignmentTermsSchema.extend({
  status: SubmissionStatusSchema,
  submitted_at: InstantSchema.nullable(),
  /** Handed in after the due time. */
  late: z.boolean(),
  /** The score after any late penalty, once returned. */
  final_score: z.number().nullable(),
});
export type StudentAssignmentSummary = z.infer<
  typeof StudentAssignmentSummarySchema
>;

/**
 * The student's own work on an assignment. can_edit: the text and files can
 * change now (not handed in, not being marked, and the window isn't closed).
 * can_submit: it can be handed in now (can_edit, with text or a file).
 * can_unsubmit: it can be taken back to change it (handed in, before the due
 * time, not being marked).
 */
export const StudentSubmissionSchema = z.object({
  status: SubmissionStatusSchema,
  body: z.string(),
  files: z.array(AssignmentFileSchema),
  submitted_at: InstantSchema.nullable(),
  late: z.boolean(),
  can_edit: z.boolean(),
  can_submit: z.boolean(),
  can_unsubmit: z.boolean(),
  /** Only once the teacher has returned it. */
  grade: ReturnedGradeSchema.nullable(),
});
export type StudentSubmission = z.infer<typeof StudentSubmissionSchema>;

/** An assignment as a student sees it, with their work. */
export const StudentAssignmentSchema = AssignmentTermsSchema.extend({
  instructions: z.string(),
  files: z.array(AssignmentFileSchema),
  submission: StudentSubmissionSchema,
});
export type StudentAssignment = z.infer<typeof StudentAssignmentSchema>;

/** Saves the text of the student's work, without handing it in. */
export const SaveSubmissionBodySchema = z.object({
  body: z.string().trim().max(20000),
});
export type SaveSubmissionBody = z.infer<typeof SaveSubmissionBodySchema>;

export const StudentAssignmentListResponseSchema = okResponse(
  z.array(StudentAssignmentSummarySchema),
);
export type StudentAssignmentListResponse = z.infer<
  typeof StudentAssignmentListResponseSchema
>;

export const StudentAssignmentResponseSchema = okResponse(
  StudentAssignmentSchema,
);
export type StudentAssignmentResponse = z.infer<
  typeof StudentAssignmentResponseSchema
>;
