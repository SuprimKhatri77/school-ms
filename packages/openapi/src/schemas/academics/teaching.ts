import {
  CourseStudentListResponseSchema,
  StudentEnrollmentListResponseSchema,
  TeacherCourseListResponseSchema,
} from "@repo/types";
import { exampleCourse, exampleSection } from "./sections.ts";

export const TeacherCourseListResponse =
  TeacherCourseListResponseSchema.openapi("TeacherCourseListResponse", {
    example: {
      success: true,
      message: "Courses",
      data: [
        {
          id: exampleCourse.id,
          is_lead: true,
          subject: exampleCourse.subject,
          section: { id: exampleSection.id, name: exampleSection.name },
          level_name: exampleSection.level.name,
          program: {
            id: exampleSection.program.id,
            name: exampleSection.program.name,
          },
          academic_year: exampleSection.academic_year,
          student_count: 32,
        },
      ],
    },
  });

export const CourseStudentListResponse =
  CourseStudentListResponseSchema.openapi("CourseStudentListResponse", {
    example: {
      success: true,
      message: "Students",
      data: [
        {
          enrollment_id: "8b9c0d1e-2f3a-4b4c-9d5e-6f7a8b9c0d1e",
          student_id: "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b",
          name: "Aarav Thapa",
          roll_number: "12",
        },
      ],
    },
  });

export const StudentEnrollmentListResponse =
  StudentEnrollmentListResponseSchema.openapi("StudentEnrollmentListResponse", {
    example: {
      success: true,
      message: "Enrollments",
      data: [
        {
          id: "8b9c0d1e-2f3a-4b4c-9d5e-6f7a8b9c0d1e",
          status: "active",
          roll_number: "12",
          enrolled_on: "2026-04-14",
          section: { id: exampleSection.id, name: exampleSection.name },
          level_name: exampleSection.level.name,
          program: {
            id: exampleSection.program.id,
            name: exampleSection.program.name,
          },
          academic_year: { ...exampleSection.academic_year, is_current: true },
          class_teacher_name: "Sita Sharma",
          courses: [exampleCourse],
        },
      ],
    },
  });
