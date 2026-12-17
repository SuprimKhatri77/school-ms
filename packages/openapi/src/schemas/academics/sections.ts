import {
  AddCourseBodySchema as AddCourseBodySchemaBase,
  CreateSectionBodySchema as CreateSectionBodySchemaBase,
  EnrollBodySchema as EnrollBodySchemaBase,
  EnrollmentListResponseSchema,
  EnrollmentResponseSchema,
  SectionDetailResponseSchema,
  SectionListResponseSchema,
  SetCourseTeachersBodySchema as SetCourseTeachersBodySchemaBase,
  UpdateEnrollmentBodySchema as UpdateEnrollmentBodySchemaBase,
  UpdateSectionBodySchema as UpdateSectionBodySchemaBase,
} from "@repo/types";

const ids = {
  section: "8b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e",
  program: "1f2e3d4c-5b6a-4978-8a9b-0c1d2e3f4a5b",
  level: "2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d",
  year: "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
  teacher: "4d5e6f7a-8b9c-4d0e-9f1a-2b3c4d5e6f7a",
  student: "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b",
  course: "6f7a8b9c-0d1e-4f2a-9b3c-4d5e6f7a8b9c",
  subject: "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d",
  enrollment: "8b9c0d1e-2f3a-4b4c-9d5e-6f7a8b9c0d1e",
};

export const exampleSection = {
  id: ids.section,
  name: "A",
  capacity: 40,
  program: {
    id: ids.program,
    code: "SCHOOL",
    name: "School (Nursery–Grade 12)",
  },
  level: { id: ids.level, name: "Grade 5", position: 8 },
  academic_year: { id: ids.year, name: "2026/27" },
  class_teacher: { id: ids.teacher, name: "Sita Sharma" },
  student_count: 32,
  course_count: 6,
  created_at: "2026-04-01T08:00:00Z",
};

export const exampleCourse = {
  id: ids.course,
  subject: { id: ids.subject, code: "MATH", name: "Mathematics" },
  teachers: [{ id: ids.teacher, name: "Sita Sharma", is_lead: true }],
};

const exampleEnrollment = {
  id: ids.enrollment,
  section_id: ids.section,
  student_id: ids.student,
  student_name: "Aarav Thapa",
  student_email: "aarav@example.com",
  status: "active" as const,
  roll_number: "12",
  enrolled_on: "2026-04-14",
};

export const CreateSectionBody = CreateSectionBodySchemaBase.openapi(
  "CreateSectionBody",
  {
    example: {
      program_level_id: ids.level,
      academic_year_id: ids.year,
      name: "A",
      class_teacher_id: ids.teacher,
      capacity: 40,
    },
  },
);

export const UpdateSectionBody = UpdateSectionBodySchemaBase.openapi(
  "UpdateSectionBody",
  { example: { name: "A", class_teacher_id: ids.teacher, capacity: 40 } },
);

export const AddCourseBody = AddCourseBodySchemaBase.openapi("AddCourseBody", {
  example: { subject_id: ids.subject },
});

export const SetCourseTeachersBody = SetCourseTeachersBodySchemaBase.openapi(
  "SetCourseTeachersBody",
  { example: { teachers: [{ teacher_id: ids.teacher, is_lead: true }] } },
);

export const EnrollBody = EnrollBodySchemaBase.openapi("EnrollBody", {
  example: { student_id: ids.student, roll_number: "12" },
});

export const UpdateEnrollmentBody = UpdateEnrollmentBodySchemaBase.openapi(
  "UpdateEnrollmentBody",
  {
    example: { status: "withdrawn", roll_number: "12", ended_on: "2026-09-30" },
  },
);

export const SectionListResponse = SectionListResponseSchema.openapi(
  "SectionListResponse",
  {
    example: {
      success: true,
      message: "Sections",
      data: [exampleSection],
      meta: { total: 1, total_pages: 1, page: 1, limit: 20, offset: 0 },
    },
  },
);

export const SectionDetailResponse = SectionDetailResponseSchema.openapi(
  "SectionDetailResponse",
  {
    example: {
      success: true,
      message: "Section",
      data: { ...exampleSection, courses: [exampleCourse] },
    },
  },
);

export const EnrollmentResponse = EnrollmentResponseSchema.openapi(
  "EnrollmentResponse",
  {
    example: {
      success: true,
      message: "Student enrolled",
      data: exampleEnrollment,
    },
  },
);

export const EnrollmentListResponse = EnrollmentListResponseSchema.openapi(
  "EnrollmentListResponse",
  {
    example: {
      success: true,
      message: "Enrollments",
      data: [exampleEnrollment],
    },
  },
);
