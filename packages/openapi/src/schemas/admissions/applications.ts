import {
  ApplicationDetailResponseSchema,
  ApplicationListResponseSchema,
  DocumentLinkResponseSchema,
  SaveApplicationBodySchema as SaveApplicationBodySchemaBase,
} from "@repo/types";
import { z } from "zod";

const ids = {
  application: "5d6e7f80-9a1b-4c2d-8e3f-4a5b6c7d8e9f",
  round: "9c0d1e2f-3a4b-4c5d-8e6f-7a8b9c0d1e2f",
  field: "a0b1c2d3-e4f5-4a6b-8c7d-8e9f0a1b2c3d",
  field2: "b1c2d3e4-f5a6-4b7c-9d8e-9f0a1b2c3d4e",
  document: "c2d3e4f5-a6b7-4c8d-8e9f-0a1b2c3d4e5f",
};

const exampleRound = {
  id: ids.round,
  title: "Grade 1 intake 2026/27",
  program: { name: "School (Nursery–Grade 12)" },
  level: { name: "Grade 1" },
  year: { name: "2026/27" },
  term: null,
  opens_on: "2026-03-15",
  closes_on: "2026-04-14",
  state: "open" as const,
};

const exampleSummary = {
  id: ids.application,
  status: "submitted" as const,
  round: exampleRound,
  student_name: "Sam Lovelace",
  submitted_at: "2026-03-20T09:30:00Z",
  decided_at: null,
  updated_at: "2026-03-20T09:30:00Z",
};

const exampleDetail = {
  ...exampleSummary,
  date_of_birth: "2019-05-05",
  guardian_name: "Ada Lovelace",
  guardian_phone: "+977 1 555 1234",
  address: "Kathmandu",
  answers: { [ids.field]: "Sunrise School", [ids.field2]: "Day" },
  fields: [
    {
      id: ids.field,
      label: "Previous school",
      help: "The school your child attended last",
      kind: "text" as const,
      options: [],
      required: true,
    },
    {
      id: ids.field2,
      label: "Shift",
      help: null,
      kind: "choice" as const,
      options: ["Morning", "Day"],
      required: false,
    },
  ],
  documents: [
    {
      id: ids.document,
      name: "Birth certificate",
      help: "A clear photo or PDF",
      required: true,
      file: {
        file_name: "Birth certificate.pdf",
        content_type: "application/pdf" as const,
        size_bytes: 482113,
        uploaded_at: "2026-03-20T09:12:00Z",
      },
    },
  ],
  editable: false,
  withdrawable: true,
  events: [
    { action: "submitted" as const, created_at: "2026-03-20T09:30:00Z" },
  ],
};

export const SaveApplicationBody = SaveApplicationBodySchemaBase.openapi(
  "SaveApplicationBody",
  {
    example: {
      student_name: "Sam Lovelace",
      date_of_birth: "2019-05-05",
      guardian_name: "Ada Lovelace",
      guardian_phone: "+977 1 555 1234",
      address: "Kathmandu",
      answers: { [ids.field]: "Sunrise School", [ids.field2]: "Day" },
    },
  },
);

export const ApplicationListResponse = ApplicationListResponseSchema.openapi(
  "ApplicationListResponse",
  {
    example: {
      success: true,
      message: "Applications",
      data: [exampleSummary],
    },
  },
);

export const ApplicationDetailResponse =
  ApplicationDetailResponseSchema.openapi("ApplicationDetailResponse", {
    example: { success: true, message: "Application", data: exampleDetail },
  });

export const UploadDocumentBody = z
  .object({
    file: z.string().openapi({
      type: "string",
      format: "binary",
      description:
        "The file: a PDF, JPEG, PNG or WebP of at most 5 MB, checked by its content",
    }),
  })
  .openapi("UploadDocumentBody");

export const DocumentLinkResponse = DocumentLinkResponseSchema.openapi(
  "DocumentLinkResponse",
  {
    example: {
      success: true,
      message: "Document link",
      data: {
        url: "https://api.cloudinary.com/v1_1/demo/image/download?public_id=...&expires_at=1774000000&signature=...",
        expires_at: "2026-03-20T09:35:00Z",
      },
    },
  },
);
