import {
  AdmissionRoundBodySchema as AdmissionRoundBodySchemaBase,
  AdmissionRoundDetailResponseSchema,
  AdmissionRoundListResponseSchema,
  PublicAdmissionRoundDetailResponseSchema,
  PublicAdmissionRoundListResponseSchema,
  SetRoundFormBodySchema as SetRoundFormBodySchemaBase,
} from "@repo/types";

const ids = {
  round: "9c0d1e2f-3a4b-4c5d-8e6f-7a8b9c0d1e2f",
  program: "1f2e3d4c-5b6a-4978-8a9b-0c1d2e3f4a5b",
  level: "2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d",
  year: "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
  field: "a0b1c2d3-e4f5-4a6b-8c7d-8e9f0a1b2c3d",
  field2: "b1c2d3e4-f5a6-4b7c-9d8e-9f0a1b2c3d4e",
  document: "c2d3e4f5-a6b7-4c8d-8e9f-0a1b2c3d4e5f",
};

const exampleField = {
  id: ids.field,
  position: 1,
  label: "Previous school",
  help: "The school your child attended last",
  kind: "text" as const,
  options: [],
  required: true,
};

const exampleChoice = {
  id: ids.field2,
  position: 2,
  label: "Shift",
  help: null,
  kind: "choice" as const,
  options: ["Morning", "Day"],
  required: false,
};

const exampleDocument = {
  id: ids.document,
  position: 1,
  name: "Birth certificate",
  help: "A clear photo or PDF",
  required: true,
};

const exampleRound = {
  id: ids.round,
  title: "Grade 1 intake 2026/27",
  program: { id: ids.program, name: "School (Nursery–Grade 12)" },
  level: { id: ids.level, name: "Grade 1" },
  year: { id: ids.year, name: "2026/27" },
  term: null,
  opens_on: "2026-03-15",
  closes_on: "2026-04-14",
  seats: 40,
  published_at: "2026-03-01T08:00:00Z",
  state: "open" as const,
  counts: { applied: 12, accepted: 3 },
};

const exampleRoundDetail = {
  ...exampleRound,
  description: "Admission to Grade 1 for the 2026/27 year.",
  created_at: "2026-02-20T08:00:00Z",
  fields: [exampleField, exampleChoice],
  documents: [exampleDocument],
  status_counts: {
    draft: 2,
    submitted: 7,
    shortlisted: 2,
    waitlisted: 0,
    accepted: 3,
    rejected: 0,
    withdrawn: 1,
  },
  has_applications: true,
  form_locked: true,
};

const examplePublicRound = {
  id: ids.round,
  title: "Grade 1 intake 2026/27",
  description: "Admission to Grade 1 for the 2026/27 year.",
  program: { name: "School (Nursery–Grade 12)" },
  level: { name: "Grade 1" },
  year: { name: "2026/27" },
  term: null,
  opens_on: "2026-03-15",
  closes_on: "2026-04-14",
  seats: 40,
  state: "open" as const,
};

export const AdmissionRoundBody = AdmissionRoundBodySchemaBase.openapi(
  "AdmissionRoundBody",
  {
    example: {
      program_level_id: ids.level,
      academic_year_id: ids.year,
      title: "Grade 1 intake 2026/27",
      description: "Admission to Grade 1 for the 2026/27 year.",
      opens_on: "2026-03-15",
      closes_on: "2026-04-14",
      seats: 40,
    },
  },
);

export const SetRoundFormBody = SetRoundFormBodySchemaBase.openapi(
  "SetRoundFormBody",
  {
    example: {
      fields: [
        {
          id: ids.field,
          label: "Previous school",
          help: "The school your child attended last",
          kind: "text",
          required: true,
        },
        {
          label: "Shift",
          kind: "choice",
          options: ["Morning", "Day"],
          required: false,
        },
      ],
      documents: [{ name: "Birth certificate", required: true }],
    },
  },
);

export const AdmissionRoundListResponse =
  AdmissionRoundListResponseSchema.openapi("AdmissionRoundListResponse", {
    example: {
      success: true,
      message: "Admission rounds",
      data: [exampleRound],
      meta: { total: 1, total_pages: 1, page: 1, limit: 20, offset: 0 },
    },
  });

export const AdmissionRoundDetailResponse =
  AdmissionRoundDetailResponseSchema.openapi("AdmissionRoundDetailResponse", {
    example: {
      success: true,
      message: "Admission round",
      data: exampleRoundDetail,
    },
  });

export const PublicAdmissionRoundListResponse =
  PublicAdmissionRoundListResponseSchema.openapi(
    "PublicAdmissionRoundListResponse",
    {
      example: {
        success: true,
        message: "Admission rounds",
        data: [examplePublicRound],
      },
    },
  );

export const PublicAdmissionRoundDetailResponse =
  PublicAdmissionRoundDetailResponseSchema.openapi(
    "PublicAdmissionRoundDetailResponse",
    {
      example: {
        success: true,
        message: "Admission round",
        data: {
          ...examplePublicRound,
          fields: [
            { ...exampleField, position: undefined },
            { ...exampleChoice, position: undefined },
          ],
          documents: [{ ...exampleDocument, position: undefined }],
        },
      },
    },
  );
