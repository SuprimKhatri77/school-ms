import {
  SubjectBodySchema as SubjectBodySchemaBase,
  SubjectListResponseSchema,
  SubjectResponseSchema,
} from "@repo/types";

export const exampleSubject = {
  id: "3f0c6a52-6d1b-4a63-9a43-2f1d8f9d2b11",
  code: "MATH-101",
  name: "Mathematics I",
  credit_hours: 3,
  is_active: true,
  created_at: "2026-09-01T08:00:00Z",
  updated_at: "2026-09-01T08:00:00Z",
};

export const SubjectBody = SubjectBodySchemaBase.openapi("SubjectBody", {
  example: { code: "MATH-101", name: "Mathematics I", credit_hours: 3 },
});

export const SubjectResponse = SubjectResponseSchema.openapi(
  "SubjectResponse",
  { example: { success: true, message: "Subject", data: exampleSubject } },
);

export const SubjectListResponse = SubjectListResponseSchema.openapi(
  "SubjectListResponse",
  {
    example: {
      success: true,
      message: "Subjects",
      data: [exampleSubject],
      meta: { total: 1, total_pages: 1, page: 1, limit: 20, offset: 0 },
    },
  },
);
