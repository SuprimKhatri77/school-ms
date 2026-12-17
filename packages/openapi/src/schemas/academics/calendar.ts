import {
  AcademicTermBodySchema as AcademicTermBodySchemaBase,
  AcademicTermResponseSchema,
  AcademicYearBodySchema as AcademicYearBodySchemaBase,
  AcademicYearDetailResponseSchema,
  AcademicYearListResponseSchema,
} from "@repo/types";

const stamps = {
  created_at: "2026-03-01T08:00:00Z",
  updated_at: "2026-03-01T08:00:00Z",
};

const yearId = "7b1f6d0e-3a52-4c1b-8f0a-5d9e2c4a1b10";

export const exampleTerms = [
  {
    id: "c2a4e8f1-91d3-4b7a-a3c5-0e6f7d8b9a21",
    academic_year_id: yearId,
    name: "First term",
    starts_on: "2026-04-14",
    ends_on: "2026-09-30",
    ...stamps,
  },
  {
    id: "d5b7f9a2-02e4-4c8b-b4d6-1f7a8e9c0b32",
    academic_year_id: yearId,
    name: "Second term",
    starts_on: "2026-10-15",
    ends_on: "2027-04-13",
    ...stamps,
  },
];

export const exampleYear = {
  id: yearId,
  name: "2026/27",
  starts_on: "2026-04-14",
  ends_on: "2027-04-13",
  is_current: true,
  ...stamps,
};

export const AcademicYearBody = AcademicYearBodySchemaBase.openapi(
  "AcademicYearBody",
  {
    example: {
      name: "2026/27",
      starts_on: "2026-04-14",
      ends_on: "2027-04-13",
    },
  },
);

export const AcademicTermBody = AcademicTermBodySchemaBase.openapi(
  "AcademicTermBody",
  {
    example: {
      name: "First term",
      starts_on: "2026-04-14",
      ends_on: "2026-09-30",
    },
  },
);

export const AcademicYearListResponse = AcademicYearListResponseSchema.openapi(
  "AcademicYearListResponse",
  {
    example: {
      success: true,
      message: "Academic years",
      data: [{ ...exampleYear, term_count: 2 }],
    },
  },
);

export const AcademicYearDetailResponse =
  AcademicYearDetailResponseSchema.openapi("AcademicYearDetailResponse", {
    example: {
      success: true,
      message: "Academic year",
      data: { ...exampleYear, terms: exampleTerms },
    },
  });

export const AcademicTermResponse = AcademicTermResponseSchema.openapi(
  "AcademicTermResponse",
  {
    example: { success: true, message: "Term created", data: exampleTerms[0] },
  },
);
