import {
  GradeBodySchema,
  ReturnedWorkResponseSchema,
  ReturnWorkBodySchema,
  StudentWorkListResponseSchema,
  StudentWorkResponseSchema,
} from "@repo/types";

const ids = {
  student: "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e",
  other: "3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f",
  file: "1f2a3b4c-5d6e-4f7a-8b8c-9d0e1f2a3b4c",
};

const exampleSummary = {
  student: {
    id: ids.student,
    name: "Anita Gurung",
    roll_number: "7",
    enrolled: true,
  },
  status: "graded" as const,
  submitted_at: "2026-05-12T09:00:00Z",
  late: true,
  file_count: 1,
  score: 18,
  final_score: 16.2,
  returned_at: null,
};

const exampleWork = {
  ...exampleSummary,
  body: "1. 3/4  2. 5/8 ...",
  files: [
    {
      id: ids.file,
      file_name: "working.jpg",
      content_type: "image/jpeg" as const,
      size_bytes: 512004,
      uploaded_at: "2026-05-12T08:55:00Z",
    },
  ],
  feedback: "Good working. Check question 7 again.",
  graded_at: "2026-05-14T11:00:00Z",
  graded_by_name: "Sita Sharma",
  can_grade: true,
};

export const StudentWorkListResponse = StudentWorkListResponseSchema.openapi(
  "StudentWorkListResponse",
  {
    example: {
      success: true,
      message: "Student work",
      data: [
        exampleSummary,
        {
          student: {
            id: ids.other,
            name: "Bikash Rai",
            roll_number: "8",
            enrolled: true,
          },
          status: "not_handed_in",
          submitted_at: null,
          late: false,
          file_count: 0,
          score: null,
          final_score: null,
          returned_at: null,
        },
      ],
    },
  },
);

export const StudentWorkResponse = StudentWorkResponseSchema.openapi(
  "StudentWorkResponse",
  { example: { success: true, message: "Student work", data: exampleWork } },
);

export const GradeBody = GradeBodySchema.openapi("GradeBody", {
  example: { score: 18, feedback: "Good working. Check question 7 again." },
});

export const ReturnWorkBody = ReturnWorkBodySchema.openapi("ReturnWorkBody", {
  example: { student_ids: [ids.student] },
});

export const ReturnedWorkResponse = ReturnedWorkResponseSchema.openapi(
  "ReturnedWorkResponse",
  {
    example: {
      success: true,
      message: "Grades returned",
      data: { returned: 1 },
    },
  },
);
