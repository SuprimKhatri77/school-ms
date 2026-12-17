import { z } from "zod";
import { okResponse, ShortCodeSchema } from "./common";

/**
 * How a program's students move up a level: yearly programs once a year,
 * term-based ones every term (semesters, for example).
 */
export const AdvancesBySchema = z.enum(["year", "term"]);
export type AdvancesBy = z.infer<typeof AdvancesBySchema>;

export const ProgramSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string().optional(),
  advances_by: AdvancesBySchema,
  is_active: z.boolean(),
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
});

export type Program = z.infer<typeof ProgramSchema>;

export const ProgramListItemSchema = ProgramSchema.extend({
  level_count: z.number().int().min(0),
});

export type ProgramListItem = z.infer<typeof ProgramListItemSchema>;

/** A subject in a level's curriculum. */
export const CurriculumSubjectSchema = z.object({
  subject_id: z.uuid(),
  code: z.string(),
  name: z.string(),
  credit_hours: z.number().optional(),
  is_elective: z.boolean(),
});

export type CurriculumSubject = z.infer<typeof CurriculumSubjectSchema>;

/** A level of a program (a grade or semester), numbered from 1. */
export const ProgramLevelSchema = z.object({
  id: z.uuid(),
  position: z.number().int().min(1),
  name: z.string(),
  subjects: z.array(CurriculumSubjectSchema),
});

export type ProgramLevel = z.infer<typeof ProgramLevelSchema>;

export const ProgramDetailSchema = ProgramSchema.extend({
  levels: z.array(ProgramLevelSchema),
});

export type ProgramDetail = z.infer<typeof ProgramDetailSchema>;

const LevelNameSchema = z.string().trim().min(1).max(60);

/** Update a program, replacing every field. Leaving out is_active means active. */
export const UpdateProgramBodySchema = z.object({
  code: ShortCodeSchema,
  name: z.string().trim().min(1).max(120),
  description: z.string().max(2000).optional(),
  advances_by: AdvancesBySchema,
  is_active: z.boolean().optional(),
});

export type UpdateProgramBody = z.infer<typeof UpdateProgramBodySchema>;

/** Create a program, optionally with its levels in order. */
export const ProgramBodySchema = UpdateProgramBodySchema.extend({
  levels: z
    .array(z.object({ name: LevelNameSchema }))
    .max(30)
    .optional(),
});

export type ProgramBody = z.infer<typeof ProgramBodySchema>;

/**
 * The program's levels in order. A level with an id is kept (with its
 * curriculum and sections); one without is created; one left out is deleted.
 */
export const SetProgramLevelsBodySchema = z.object({
  levels: z
    .array(z.object({ id: z.uuid().optional(), name: LevelNameSchema }))
    .min(1)
    .max(30),
});

export type SetProgramLevelsBody = z.infer<typeof SetProgramLevelsBodySchema>;

/** A level's whole curriculum; an empty list clears it. */
export const SetCurriculumBodySchema = z.object({
  subjects: z
    .array(
      z.object({ subject_id: z.uuid(), is_elective: z.boolean().optional() }),
    )
    .max(100),
});

export type SetCurriculumBody = z.infer<typeof SetCurriculumBodySchema>;

export const ProgramListResponseSchema = okResponse(
  z.array(ProgramListItemSchema),
);
export type ProgramListResponse = z.infer<typeof ProgramListResponseSchema>;

export const ProgramDetailResponseSchema = okResponse(ProgramDetailSchema);
export type ProgramDetailResponse = z.infer<typeof ProgramDetailResponseSchema>;
