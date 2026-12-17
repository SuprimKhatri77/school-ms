import { z } from "zod";
import { DateSchema, okResponse, pagedResponse } from "./common";

/** A related record named in a response, such as a section's academic year. */
export const RefSchema = z.object({ id: z.uuid(), name: z.string() });
export type Ref = z.infer<typeof RefSchema>;

export const SubjectRefSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  credit_hours: z.number().optional(),
});
export type SubjectRef = z.infer<typeof SubjectRefSchema>;

/**
 * A class or batch: one level of a program in one academic year, and one term
 * for term-based programs. Its level, year and term never change.
 */
export const SectionSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  capacity: z.number().int().optional(),
  program: z.object({ id: z.uuid(), code: z.string(), name: z.string() }),
  level: z.object({
    id: z.uuid(),
    name: z.string(),
    position: z.number().int(),
  }),
  academic_year: RefSchema,
  academic_term: RefSchema.optional(),
  class_teacher: RefSchema.optional(),
  student_count: z.number().int(),
  course_count: z.number().int(),
  created_at: z.iso.datetime({ offset: true }),
});
export type Section = z.infer<typeof SectionSchema>;

export const CourseTeacherSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  is_lead: z.boolean(),
});
export type CourseTeacher = z.infer<typeof CourseTeacherSchema>;

/** A subject taught to a section, with its teachers (leads first). */
export const SectionCourseSchema = z.object({
  id: z.uuid(),
  subject: SubjectRefSchema,
  teachers: z.array(CourseTeacherSchema),
});
export type SectionCourse = z.infer<typeof SectionCourseSchema>;

export const SectionDetailSchema = SectionSchema.extend({
  courses: z.array(SectionCourseSchema),
});
export type SectionDetail = z.infer<typeof SectionDetailSchema>;

export const ListSectionsQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),
  academic_term_id: z.uuid().optional(),
  program_id: z.uuid().optional(),
  program_level_id: z.uuid().optional(),
  page: z.number().int().min(1).max(1000).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});
export type ListSectionsQuery = z.infer<typeof ListSectionsQuerySchema>;

const SectionNameSchema = z.string().trim().min(1).max(50);
const CapacitySchema = z.number().int().min(1).max(10000);

/**
 * Create a section. academic_term_id is required for term-based programs and
 * not allowed for yearly ones. The section starts with a course for every
 * subject in its level's curriculum.
 */
export const CreateSectionBodySchema = z.object({
  program_level_id: z.uuid(),
  academic_year_id: z.uuid(),
  academic_term_id: z.uuid().optional(),
  name: SectionNameSchema,
  class_teacher_id: z.uuid().optional(),
  capacity: CapacitySchema.optional(),
});
export type CreateSectionBody = z.infer<typeof CreateSectionBodySchema>;

/** Replace what can change about a section; fields left out are cleared. */
export const UpdateSectionBodySchema = z.object({
  name: SectionNameSchema,
  class_teacher_id: z.uuid().optional(),
  capacity: CapacitySchema.optional(),
});
export type UpdateSectionBody = z.infer<typeof UpdateSectionBodySchema>;

export const AddCourseBodySchema = z.object({ subject_id: z.uuid() });
export type AddCourseBody = z.infer<typeof AddCourseBodySchema>;

/** The course's whole set of teachers; an empty list removes them all. */
export const SetCourseTeachersBodySchema = z.object({
  teachers: z
    .array(z.object({ teacher_id: z.uuid(), is_lead: z.boolean().optional() }))
    .max(10),
});
export type SetCourseTeachersBody = z.infer<typeof SetCourseTeachersBodySchema>;

export const EnrollmentStatusSchema = z.enum([
  "active",
  "completed",
  "withdrawn",
  "transferred",
]);
export type EnrollmentStatus = z.infer<typeof EnrollmentStatusSchema>;

/** A student in a section. ended_on is set exactly when it isn't active. */
export const EnrollmentSchema = z.object({
  id: z.uuid(),
  section_id: z.uuid(),
  student_id: z.uuid(),
  student_name: z.string(),
  student_email: z.email(),
  status: EnrollmentStatusSchema,
  roll_number: z.string().optional(),
  enrolled_on: DateSchema,
  ended_on: DateSchema.optional(),
});
export type Enrollment = z.infer<typeof EnrollmentSchema>;

/** Enroll a student. enrolled_on defaults to today where the institution is. */
export const EnrollBodySchema = z.object({
  student_id: z.uuid(),
  roll_number: z.string().trim().max(20).optional(),
  enrolled_on: DateSchema.optional(),
});
export type EnrollBody = z.infer<typeof EnrollBodySchema>;

/**
 * Change an enrollment. Ending one records ended_on (today by default);
 * making it active again clears it. Leaving out roll_number clears it.
 */
export const UpdateEnrollmentBodySchema = z.object({
  status: EnrollmentStatusSchema,
  roll_number: z.string().trim().max(20).optional(),
  ended_on: DateSchema.optional(),
});
export type UpdateEnrollmentBody = z.infer<typeof UpdateEnrollmentBodySchema>;

export const SectionListResponseSchema = pagedResponse(SectionSchema);
export type SectionListResponse = z.infer<typeof SectionListResponseSchema>;

export const SectionDetailResponseSchema = okResponse(SectionDetailSchema);
export type SectionDetailResponse = z.infer<typeof SectionDetailResponseSchema>;

export const EnrollmentResponseSchema = okResponse(EnrollmentSchema);
export type EnrollmentResponse = z.infer<typeof EnrollmentResponseSchema>;

export const EnrollmentListResponseSchema = okResponse(
  z.array(EnrollmentSchema),
);
export type EnrollmentListResponse = z.infer<
  typeof EnrollmentListResponseSchema
>;
