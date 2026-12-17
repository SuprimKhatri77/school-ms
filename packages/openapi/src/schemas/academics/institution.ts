import {
  InstitutionBodySchema as InstitutionBodySchemaBase,
  InstitutionResponseSchema,
} from "@repo/types";

export const exampleInstitution = {
  name: "Everest Secondary School",
  short_name: "Everest",
  kind: "school" as const,
  email: "office@everest.edu.np",
  phone: "+977 1 4000000",
  address: "Lalitpur, Nepal",
  website: "https://everest.edu.np",
  timezone: "Asia/Kathmandu",
  calendar: "bs" as const,
  currency: "NPR",
  updated_at: "2026-09-01T08:00:00Z",
};

export const InstitutionBody = InstitutionBodySchemaBase.openapi(
  "InstitutionBody",
  {
    example: {
      name: "Everest Secondary School",
      short_name: "Everest",
      kind: "school",
      email: "office@everest.edu.np",
      timezone: "Asia/Kathmandu",
      calendar: "bs",
      currency: "NPR",
    },
  },
);

export const InstitutionResponse = InstitutionResponseSchema.openapi(
  "InstitutionResponse",
  {
    example: {
      success: true,
      message: "Institution",
      data: exampleInstitution,
    },
  },
);
