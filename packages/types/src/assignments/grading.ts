import { z } from "zod";
import { okResponse } from "../academics/common";
import { AssignmentFileSchema } from "./teacher";

const InstantSchema = z.iso.datetime({ offset: true });

/**
 * A student's work as the teacher sees it. not_handed_in: nothing handed in
 * (a draft stays the student's). handed_in: waiting for a grade. graded: graded,
 * not yet returned, so the student doesn't see it. returned: the student sees
 * the grade; changing it afterwards shows the change at once.
 */
export const WorkStatusSchema = z.enum([
  "not_handed_in",
  "handed_in",
  "graded",
  "returned",
]);
export type WorkStatus = z.infer<typeof WorkStatusSchema>;

/** A student of the assignment, as its teachers see them. */
export const WorkStudentSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  roll_number: z.string().nullable(),
  /** False for a student who has left the section but has work here. */
  enrolled: z.boolean(),
});

/**
 * One student's line in the teacher's list. final_score is the score after
 * the late penalty (the same as score when there is none).
 */
export const StudentWorkSummarySchema = z.object({
  student: WorkStudentSchema,
  status: WorkStatusSchema,
  submitted_at: InstantSchema.nullable(),
  late: z.boolean(),
  file_count: z.number().int(),
  score: z.number().nullable(),
  final_score: z.number().nullable(),
  returned_at: InstantSchema.nullable(),
});
export type StudentWorkSummary = z.infer<typeof StudentWorkSummarySchema>;

/**
 * One student's work, to grade. body and files are what they handed in (empty
 * when nothing is handed in). can_grade: the work is handed in, or the time to
 * hand it in is over (missing work can be graded, e.g. 0).
 */
export const StudentWorkSchema = StudentWorkSummarySchema.extend({
  body: z.string(),
  files: z.array(AssignmentFileSchema),
  feedback: z.string(),
  graded_at: InstantSchema.nullable(),
  graded_by_name: z.string().nullable(),
  can_grade: z.boolean(),
});
export type StudentWork = z.infer<typeof StudentWorkSchema>;

/** A score: 0 or more, with at most two decimal places. */
export const ScoreSchema = z
  .number()
  .min(0)
  .max(1000)
  .refine((score) => Math.abs(score * 100 - Math.round(score * 100)) < 1e-6, {
    message: "Use at most two decimal places",
  });

/**
 * Grades a student's work. score is required for a scored assignment (up to
 * its points) and not allowed for an unscored one. Saving a returned grade
 * shows the change to the student at once.
 */
export const GradeBodySchema = z.object({
  score: ScoreSchema.optional(),
  feedback: z.string().trim().max(5000).optional(),
});
export type GradeBody = z.infer<typeof GradeBodySchema>;

/** Returns graded work: the given students' or, without student_ids, all. */
export const ReturnWorkBodySchema = z.object({
  student_ids: z.array(z.uuid()).min(1).max(500).optional(),
});
export type ReturnWorkBody = z.infer<typeof ReturnWorkBodySchema>;

export const ReturnedWorkSchema = z.object({
  /** How many students' grades were returned now. */
  returned: z.number().int(),
});
export type ReturnedWork = z.infer<typeof ReturnedWorkSchema>;

export const StudentWorkListResponseSchema = okResponse(
  z.array(StudentWorkSummarySchema),
);
export type StudentWorkListResponse = z.infer<
  typeof StudentWorkListResponseSchema
>;

export const StudentWorkResponseSchema = okResponse(StudentWorkSchema);
export type StudentWorkResponse = z.infer<typeof StudentWorkResponseSchema>;

export const ReturnedWorkResponseSchema = okResponse(ReturnedWorkSchema);
export type ReturnedWorkResponse = z.infer<typeof ReturnedWorkResponseSchema>;
