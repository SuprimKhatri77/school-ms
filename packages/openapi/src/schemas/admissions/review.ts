import {
  AcceptApplicationBodySchema,
  AddApplicationNoteBodySchema,
  DecideApplicationBodySchema,
  StaffApplicationDetailResponseSchema,
  StaffApplicationListResponseSchema,
} from "@repo/types";

const ids = {
  application: "5d6e7f80-9a1b-4c2d-8e3f-4a5b6c7d8e9f",
  round: "9c0d1e2f-3a4b-4c5d-8e6f-7a8b9c0d1e2f",
  program: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
  level: "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e",
  year: "3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f",
  field: "a0b1c2d3-e4f5-4a6b-8c7d-8e9f0a1b2c3d",
  document: "c2d3e4f5-a6b7-4c8d-8e9f-0a1b2c3d4e5f",
  section: "4d5e6f7a-8b9c-4d0e-9f1a-3b4c5d6e7f8a",
};

const applicant = { name: "Ada Lovelace", email: "ada@example.com" };

export const StaffApplicationListResponse =
  StaffApplicationListResponseSchema.openapi("StaffApplicationListResponse", {
    example: {
      success: true,
      message: "Applications",
      data: [
        {
          id: ids.application,
          status: "submitted",
          student_name: "Sam Lovelace",
          applicant,
          round: { id: ids.round, name: "Grade 1 intake 2026/27" },
          submitted_at: "2026-03-20T09:30:00Z",
          decided_at: null,
        },
      ],
      meta: { page: 1, limit: 20, total: 1, total_pages: 1, offset: 0 },
    },
  });

export const StaffApplicationDetailResponse =
  StaffApplicationDetailResponseSchema.openapi(
    "StaffApplicationDetailResponse",
    {
      example: {
        success: true,
        message: "Application",
        data: {
          id: ids.application,
          status: "shortlisted",
          student_name: "Sam Lovelace",
          date_of_birth: "2019-05-05",
          guardian_name: "Ada Lovelace",
          guardian_phone: "+977 1 555 1234",
          address: "Kathmandu",
          answers: { [ids.field]: "Sunrise School" },
          fields: [
            {
              id: ids.field,
              label: "Previous school",
              help: null,
              kind: "text",
              options: [],
              required: true,
            },
          ],
          documents: [
            {
              id: ids.document,
              name: "Birth certificate",
              help: null,
              required: true,
              file: {
                file_name: "Birth certificate.pdf",
                content_type: "application/pdf",
                size_bytes: 482113,
                uploaded_at: "2026-03-20T09:12:00Z",
              },
            },
          ],
          submitted_at: "2026-03-20T09:30:00Z",
          decided_at: null,
          updated_at: "2026-03-22T10:00:00Z",
          applicant,
          round: {
            id: ids.round,
            title: "Grade 1 intake 2026/27",
            program: { id: ids.program, name: "School (Nursery–Grade 12)" },
            level: { id: ids.level, name: "Grade 1" },
            year: { id: ids.year, name: "2026/27" },
            term: null,
            seats: 40,
            accepted: 12,
          },
          events: [
            {
              action: "submitted",
              note: null,
              actor_name: "Ada Lovelace",
              created_at: "2026-03-20T09:30:00Z",
            },
            {
              action: "shortlisted",
              note: "Strong interview",
              actor_name: "Office admin",
              created_at: "2026-03-22T10:00:00Z",
            },
          ],
          enrollment: null,
          decisions: ["waitlisted", "rejected", "accepted"],
        },
      },
    },
  );

export const AddApplicationNoteBody = AddApplicationNoteBodySchema.openapi(
  "AddApplicationNoteBody",
  { example: { note: "Called the guardian about the birth certificate." } },
);

export const DecideApplicationBody = DecideApplicationBodySchema.openapi(
  "DecideApplicationBody",
  { example: { decision: "shortlisted", note: "Strong interview" } },
);

export const AcceptApplicationBody = AcceptApplicationBodySchema.openapi(
  "AcceptApplicationBody",
  { example: { section_id: ids.section, roll_number: "12" } },
);
