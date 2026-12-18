import {
  AssignmentBodySchema as AssignmentBodySchemaBase,
  CourseOverviewResponseSchema,
  FileLinkResponseSchema,
  TeacherAssignmentListResponseSchema,
  TeacherAssignmentResponseSchema,
} from "@repo/types";
import { z } from "zod";
import { exampleCourse, exampleSection } from "../academics/sections.ts";

const ids = {
  assignment: "9d0e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1f2a",
  file: "0e1f2a3b-4c5d-4e6f-9a7b-8c9d0e1f2a3b",
};

const exampleFile = {
  id: ids.file,
  file_name: "Worksheet 4.pdf",
  content_type: "application/pdf" as const,
  size_bytes: 248113,
  uploaded_at: "2026-05-04T08:10:00Z",
};

const exampleAssignment = {
  id: ids.assignment,
  course_id: exampleCourse.id,
  title: "Fractions worksheet",
  instructions: "Solve questions 1 to 12 and show your working.",
  due_at: "2026-05-11T18:14:00Z",
  due_on: "2026-05-11",
  due_time: "23:59",
  points: 20,
  late_policy: "penalty" as const,
  late_penalty_percent: 10,
  late_until: "2026-05-13T18:14:00Z",
  late_until_on: "2026-05-13",
  late_until_time: "23:59",
  published_at: "2026-05-04T08:15:00Z",
  created_by_name: "Sita Sharma",
  created_at: "2026-05-04T08:00:00Z",
  updated_at: "2026-05-04T08:15:00Z",
  files: [exampleFile],
  has_submissions: false,
  max_score: null,
};

export const AssignmentBody = AssignmentBodySchemaBase.openapi(
  "AssignmentBody",
  {
    example: {
      title: "Fractions worksheet",
      instructions: "Solve questions 1 to 12 and show your working.",
      due_on: "2026-05-11",
      due_time: "23:59",
      points: 20,
      late_policy: "penalty",
      late_penalty_percent: 10,
      late_until_on: "2026-05-13",
      late_until_time: "23:59",
    },
  },
);

export const CourseOverviewResponse = CourseOverviewResponseSchema.openapi(
  "CourseOverviewResponse",
  {
    example: {
      success: true,
      message: "Course",
      data: {
        id: exampleCourse.id,
        subject: exampleCourse.subject,
        section: { id: exampleSection.id, name: exampleSection.name },
        level_name: exampleSection.level.name,
        program: {
          id: exampleSection.program.id,
          name: exampleSection.program.name,
        },
        academic_year: exampleSection.academic_year,
        academic_term: null,
        student_count: 32,
      },
    },
  },
);

export const TeacherAssignmentListResponse =
  TeacherAssignmentListResponseSchema.openapi("TeacherAssignmentListResponse", {
    example: {
      success: true,
      message: "Assignments",
      data: [
        {
          id: ids.assignment,
          title: exampleAssignment.title,
          due_at: exampleAssignment.due_at,
          points: 20,
          late_policy: "penalty",
          published_at: exampleAssignment.published_at,
          file_count: 1,
          submitted_count: 18,
          graded_count: 10,
          returned_count: 4,
        },
      ],
    },
  });

export const TeacherAssignmentResponse =
  TeacherAssignmentResponseSchema.openapi("TeacherAssignmentResponse", {
    example: {
      success: true,
      message: "Assignment",
      data: exampleAssignment,
    },
  });

export const UploadAssignmentFileBody = z
  .object({
    file: z.string().openapi({
      type: "string",
      format: "binary",
      description:
        "The file: a PDF, JPEG, PNG or WebP of at most 5 MB, checked by its content",
    }),
  })
  .openapi("UploadAssignmentFileBody");

export const FileLinkResponse = FileLinkResponseSchema.openapi(
  "FileLinkResponse",
  {
    example: {
      success: true,
      message: "File link",
      data: {
        url: "https://api.cloudinary.com/v1_1/demo/image/download?public_id=...&expires_at=1774000000&signature=...",
        expires_at: "2026-05-04T08:35:00Z",
      },
    },
  },
);
