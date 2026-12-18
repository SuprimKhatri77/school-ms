import { z } from "zod";
import {
  DateSchema,
  DeletedResponseSchema,
  okResponse,
} from "../academics/common";
import { RefSchema, SubjectRefSchema } from "../academics/sections";

const InstantSchema = z.iso.datetime({ offset: true });

/** A time of day, HH:MM on a 24-hour clock. */
export const TimeOfDaySchema = z
  .string()
  .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Enter a time like 23:59");

/**
 * What happens to work handed in after the due time. none: it isn't taken.
 * accept: it is taken and marked late. penalty: also late_penalty_percent off
 * its score. late_until, when set, is when late work stops being taken.
 */
export const LatePolicySchema = z.enum(["none", "accept", "penalty"]);
export type LatePolicy = z.infer<typeof LatePolicySchema>;

/** A file attached to an assignment or a submission. */
export const AssignmentFileSchema = z.object({
  id: z.uuid(),
  file_name: z.string(),
  content_type: z.enum([
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
  ]),
  size_bytes: z.number().int(),
  uploaded_at: InstantSchema,
});
export type AssignmentFile = z.infer<typeof AssignmentFileSchema>;

/** A course, with what its page heading needs. */
export const CourseOverviewSchema = z.object({
  id: z.uuid(),
  subject: SubjectRefSchema,
  section: RefSchema,
  level_name: z.string(),
  program: RefSchema,
  academic_year: RefSchema,
  academic_term: RefSchema.nullable(),
  student_count: z.number().int(),
});
export type CourseOverview = z.infer<typeof CourseOverviewSchema>;

/** One of a course's assignments in its teachers' list. */
export const TeacherAssignmentSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  due_at: InstantSchema,
  /** Null when the work isn't scored (feedback only). */
  points: z.number().int().nullable(),
  late_policy: LatePolicySchema,
  /** Null while a draft only the course's teachers see. */
  published_at: InstantSchema.nullable(),
  file_count: z.number().int(),
  submitted_count: z.number().int(),
  graded_count: z.number().int(),
  returned_count: z.number().int(),
});
export type TeacherAssignmentSummary = z.infer<
  typeof TeacherAssignmentSummarySchema
>;

/**
 * An assignment as its teachers see it. due_on/due_time (and
 * late_until_on/late_until_time) are due_at (late_until) as a date and time of
 * day in the school's time zone, as the form takes them.
 */
export const TeacherAssignmentSchema = z.object({
  id: z.uuid(),
  course_id: z.uuid(),
  title: z.string(),
  instructions: z.string(),
  due_at: InstantSchema,
  due_on: DateSchema,
  due_time: TimeOfDaySchema,
  points: z.number().int().nullable(),
  late_policy: LatePolicySchema,
  late_penalty_percent: z.number().int().nullable(),
  late_until: InstantSchema.nullable(),
  late_until_on: DateSchema.nullable(),
  late_until_time: TimeOfDaySchema.nullable(),
  published_at: InstantSchema.nullable(),
  created_by_name: z.string().nullable(),
  created_at: InstantSchema,
  updated_at: InstantSchema,
  files: z.array(AssignmentFileSchema),
  /** Any student has started work on it: it can't be unpublished or deleted. */
  has_submissions: z.boolean(),
  /** The highest score given, which points can't go below. */
  max_score: z.number().nullable(),
});
export type TeacherAssignment = z.infer<typeof TeacherAssignmentSchema>;

/**
 * Create or replace an assignment. Times are in the school's time zone.
 * late_penalty_percent is required for the penalty policy (which also needs
 * points) and not allowed otherwise. late_until_on and late_until_time go
 * together, after the due time, and only when late work is taken. Fields left
 * out (instructions, points, the late cutoff) are cleared.
 */
export const AssignmentBodySchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    instructions: z.string().trim().max(10000).optional(),
    due_on: DateSchema,
    // Empty is "required", as the API answers; anything else must be a time.
    due_time: z.string().min(1).pipe(TimeOfDaySchema),
    points: z.number().int().min(1).max(1000).optional(),
    late_policy: LatePolicySchema,
    late_penalty_percent: z.number().int().min(1).max(100).optional(),
    late_until_on: DateSchema.optional(),
    late_until_time: TimeOfDaySchema.optional(),
  })
  .superRefine((body, ctx) => {
    if (body.late_policy === "penalty") {
      if (body.late_penalty_percent === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["late_penalty_percent"],
          message: "Enter the penalty for late work",
        });
      }
      if (body.points === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["points"],
          message: "A late penalty needs points to take it from",
        });
      }
    } else if (body.late_penalty_percent !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["late_penalty_percent"],
        message: "Only the penalty policy takes a late penalty",
      });
    }

    const until = body.late_until_on ?? body.late_until_time;
    if (until === undefined) return;
    if (body.late_policy === "none") {
      ctx.addIssue({
        code: "custom",
        path: ["late_until_on"],
        message: "Late work isn't taken, so it has no cutoff",
      });
      return;
    }
    if (
      body.late_until_on === undefined ||
      body.late_until_time === undefined
    ) {
      ctx.addIssue({
        code: "custom",
        path: [
          body.late_until_on === undefined
            ? "late_until_on"
            : "late_until_time",
        ],
        message: "Enter both the date and the time late work is taken until",
      });
      return;
    }
    // Same zone, same formats: the strings compare in time order.
    if (
      `${body.late_until_on} ${body.late_until_time}` <=
      `${body.due_on} ${body.due_time}`
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["late_until_on"],
        message: "Late work must be taken until after the due time",
      });
    }
  });
export type AssignmentBody = z.infer<typeof AssignmentBodySchema>;

/** A link to a stored file. It stops working at expires_at, minutes away. */
export const FileLinkSchema = z.object({
  url: z.url(),
  expires_at: InstantSchema,
});
export type FileLink = z.infer<typeof FileLinkSchema>;

export const CourseOverviewResponseSchema = okResponse(CourseOverviewSchema);
export type CourseOverviewResponse = z.infer<
  typeof CourseOverviewResponseSchema
>;

export const TeacherAssignmentListResponseSchema = okResponse(
  z.array(TeacherAssignmentSummarySchema),
);
export type TeacherAssignmentListResponse = z.infer<
  typeof TeacherAssignmentListResponseSchema
>;

export const TeacherAssignmentResponseSchema = okResponse(
  TeacherAssignmentSchema,
);
export type TeacherAssignmentResponse = z.infer<
  typeof TeacherAssignmentResponseSchema
>;

export const FileLinkResponseSchema = okResponse(FileLinkSchema);
export type FileLinkResponse = z.infer<typeof FileLinkResponseSchema>;

export const AssignmentDeletedResponseSchema = DeletedResponseSchema;
