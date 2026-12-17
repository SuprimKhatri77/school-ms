import {
  ProgramBodySchema as ProgramBodySchemaBase,
  ProgramDetailResponseSchema,
  ProgramListResponseSchema,
  SetCurriculumBodySchema as SetCurriculumBodySchemaBase,
  SetProgramLevelsBodySchema as SetProgramLevelsBodySchemaBase,
  UpdateProgramBodySchema as UpdateProgramBodySchemaBase,
} from "@repo/types";

const exampleProgram = {
  id: "7b1e2d90-4c55-4e0a-8a52-5c6d3f4a9e10",
  code: "BSC-CSIT",
  name: "BSc Computer Science and IT",
  description: "Four-year bachelor's program",
  advances_by: "term",
  is_active: true,
  created_at: "2026-09-01T08:00:00Z",
  updated_at: "2026-09-01T08:00:00Z",
};

const exampleDetail = {
  ...exampleProgram,
  levels: [
    {
      id: "c2a8f0de-1b7a-4d0f-9b0e-8f3c1a6d2e41",
      position: 1,
      name: "Semester 1",
      subjects: [
        {
          subject_id: "3f0c6a52-6d1b-4a63-9a43-2f1d8f9d2b11",
          code: "MATH-101",
          name: "Mathematics I",
          credit_hours: 3,
          is_elective: false,
        },
      ],
    },
    {
      id: "5d9e7b33-0a64-4f1c-b6a2-1e8d4c7f3a92",
      position: 2,
      name: "Semester 2",
      subjects: [],
    },
  ],
};

export const ProgramBody = ProgramBodySchemaBase.openapi("ProgramBody", {
  example: {
    code: "SCHOOL",
    name: "School",
    advances_by: "year",
    levels: [
      { name: "Nursery" },
      { name: "Grade 1" },
      { name: "Grade 2" },
      { name: "Grade 12" },
    ],
  },
});

export const UpdateProgramBody = UpdateProgramBodySchemaBase.openapi(
  "UpdateProgramBody",
  {
    example: {
      code: "BSC-CSIT",
      name: "BSc Computer Science and IT",
      description: "Four-year bachelor's program",
      advances_by: "term",
      is_active: true,
    },
  },
);

export const SetProgramLevelsBody = SetProgramLevelsBodySchemaBase.openapi(
  "SetProgramLevelsBody",
  {
    example: {
      levels: [
        { id: "c2a8f0de-1b7a-4d0f-9b0e-8f3c1a6d2e41", name: "Semester 1" },
        { name: "Semester 2" },
      ],
    },
  },
);

export const SetCurriculumBody = SetCurriculumBodySchemaBase.openapi(
  "SetCurriculumBody",
  {
    example: {
      subjects: [
        {
          subject_id: "3f0c6a52-6d1b-4a63-9a43-2f1d8f9d2b11",
          is_elective: false,
        },
      ],
    },
  },
);

export const ProgramListResponse = ProgramListResponseSchema.openapi(
  "ProgramListResponse",
  {
    example: {
      success: true,
      message: "Programs",
      data: [{ ...exampleProgram, level_count: 8 }],
    },
  },
);

export const ProgramDetailResponse = ProgramDetailResponseSchema.openapi(
  "ProgramDetailResponse",
  { example: { success: true, message: "Program", data: exampleDetail } },
);
