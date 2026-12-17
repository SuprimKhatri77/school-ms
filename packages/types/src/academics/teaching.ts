import { z } from "zod";
import { DateSchema, okResponse } from "./common";
import {
  EnrollmentStatusSchema,
  RefSchema,
  SectionCourseSchema,
  SubjectRefSchema,
} from "./sections";

/** A course the signed-in teacher teaches. */
export const TeacherCourseSchema = z.object({
  id: z.uuid(),
  is_lead: z.boolean(),
  subject: SubjectRefSchema,
  section: RefSchema,
  level_name: z.string(),
  program: RefSchema,
  academic_year: RefSchema,
  academic_term: RefSchema.optional(),
  student_count: z.number().int(),
});
export type TeacherCourse = z.infer<typeof TeacherCourseSchema>;

export const TeacherCoursesQuerySchema = z.object({
  /** Defaults to the current academic year. */
  academic_year_id: z.uuid().optional(),
});
export type TeacherCoursesQuery = z.infer<typeof TeacherCoursesQuerySchema>;

/** A student on a course's roster. Teachers don't get contact details. */
export const CourseStudentSchema = z.object({
  enrollment_id: z.uuid(),
  student_id: z.uuid(),
  name: z.string(),
  roll_number: z.string().optional(),
});
export type CourseStudent = z.infer<typeof CourseStudentSchema>;

/** One of the signed-in student's enrollments, with its courses. */
export const StudentEnrollmentSchema = z.object({
  id: z.uuid(),
  status: EnrollmentStatusSchema,
  roll_number: z.string().optional(),
  enrolled_on: DateSchema,
  ended_on: DateSchema.optional(),
  section: RefSchema,
  level_name: z.string(),
  program: RefSchema,
  academic_year: RefSchema.extend({ is_current: z.boolean() }),
  academic_term: RefSchema.optional(),
  class_teacher_name: z.string().optional(),
  courses: z.array(SectionCourseSchema),
});
export type StudentEnrollment = z.infer<typeof StudentEnrollmentSchema>;

export const TeacherCourseListResponseSchema = okResponse(
  z.array(TeacherCourseSchema),
);
export type TeacherCourseListResponse = z.infer<
  typeof TeacherCourseListResponseSchema
>;

export const CourseStudentListResponseSchema = okResponse(
  z.array(CourseStudentSchema),
);
export type CourseStudentListResponse = z.infer<
  typeof CourseStudentListResponseSchema
>;

export const StudentEnrollmentListResponseSchema = okResponse(
  z.array(StudentEnrollmentSchema),
);
export type StudentEnrollmentListResponse = z.infer<
  typeof StudentEnrollmentListResponseSchema
>;
