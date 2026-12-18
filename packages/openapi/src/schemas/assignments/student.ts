import {
  SaveSubmissionBodySchema,
  StudentAssignmentListResponseSchema,
  StudentAssignmentResponseSchema,
} from "@repo/types";
import { z } from "zod";
import { exampleCourse } from "../academics/sections.ts";

const ids = {
  assignment: "9d0e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1f2a",
  file: "0e1f2a3b-4c5d-4e6f-9a7b-8c9d0e1f2a3b",
  submissionFile: "1f2a3b4c-5d6e-4f7a-8b8c-9d0e1f2a3b4c",
};

const terms = {
  id: ids.assignment,
  title: "Fractions worksheet",
  course: {
    id: exampleCourse.id,
    subject: exampleCourse.subject,
  },
  due_at: "2026-05-11T18:14:00Z",
  points: 20,
  late_policy: "penalty" as const,
  late_penalty_percent: 10,
  late_until: "2026-05-13T18:14:00Z",
  window: "open" as const,
};

const exampleAssignment = {
  ...terms,
  instructions: "Solve questions 1 to 12 and show your working.",
  files: [
    {
      id: ids.file,
      file_name: "Worksheet 4.pdf",
      content_type: "application/pdf" as const,
      size_bytes: 248113,
      uploaded_at: "2026-05-04T08:10:00Z",
    },
  ],
  submission: {
    status: "draft" as const,
    body: "1. 3/4  2. 5/8 ...",
    files: [
      {
        id: ids.submissionFile,
        file_name: "working.jpg",
        content_type: "image/jpeg" as const,
        size_bytes: 512004,
        uploaded_at: "2026-05-05T09:30:00Z",
      },
    ],
    submitted_at: null,
    late: false,
    can_edit: true,
    can_submit: true,
    can_unsubmit: false,
    grade: null,
  },
};

export const StudentAssignmentListResponse =
  StudentAssignmentListResponseSchema.openapi("StudentAssignmentListResponse", {
    example: {
      success: true,
      message: "Assignments",
      data: [
        {
          ...terms,
          status: "draft",
          submitted_at: null,
          late: false,
          final_score: null,
        },
        {
          ...terms,
          title: "Decimals quiz",
          status: "returned",
          submitted_at: "2026-05-12T09:00:00Z",
          late: true,
          final_score: 16.2,
        },
      ],
    },
  });

export const StudentAssignmentResponse =
  StudentAssignmentResponseSchema.openapi("StudentAssignmentResponse", {
    example: {
      success: true,
      message: "Assignment",
      data: exampleAssignment,
    },
  });

export const SaveSubmissionBody = SaveSubmissionBodySchema.openapi(
  "SaveSubmissionBody",
  { example: { body: "1. 3/4  2. 5/8 ..." } },
);

export const UploadSubmissionFileBody = z
  .object({
    file: z.string().openapi({
      type: "string",
      format: "binary",
      description:
        "The file: a PDF, JPEG, PNG or WebP of at most 5 MB, checked by its content",
    }),
  })
  .openapi("UploadSubmissionFileBody");
