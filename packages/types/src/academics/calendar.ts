import { z } from "zod";
import { DateSchema, okResponse } from "./common";

export const AcademicTermSchema = z.object({
  id: z.uuid(),
  academic_year_id: z.uuid(),
  name: z.string(),
  starts_on: DateSchema,
  ends_on: DateSchema,
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
});

export type AcademicTerm = z.infer<typeof AcademicTermSchema>;

export const AcademicYearSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  starts_on: DateSchema,
  ends_on: DateSchema,
  /** The year the app shows by default; at most one is current. */
  is_current: z.boolean(),
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
});

export type AcademicYear = z.infer<typeof AcademicYearSchema>;

export const AcademicYearListItemSchema = AcademicYearSchema.extend({
  term_count: z.number().int().min(0),
});

export type AcademicYearListItem = z.infer<typeof AcademicYearListItemSchema>;

/** A year with its terms, ordered by start date. */
export const AcademicYearDetailSchema = AcademicYearSchema.extend({
  terms: z.array(AcademicTermSchema),
});

export type AcademicYearDetail = z.infer<typeof AcademicYearDetailSchema>;

/** Create or replace an academic year. The end must be after the start. */
export const AcademicYearBodySchema = z.object({
  name: z.string().trim().min(1).max(50),
  starts_on: DateSchema,
  ends_on: DateSchema,
});

export type AcademicYearBody = z.infer<typeof AcademicYearBodySchema>;

/** Create or replace a term. It must lie within its year. */
export const AcademicTermBodySchema = z.object({
  name: z.string().trim().min(1).max(50),
  starts_on: DateSchema,
  ends_on: DateSchema,
});

export type AcademicTermBody = z.infer<typeof AcademicTermBodySchema>;

export const AcademicYearListResponseSchema = okResponse(
  z.array(AcademicYearListItemSchema),
);
export type AcademicYearListResponse = z.infer<
  typeof AcademicYearListResponseSchema
>;

export const AcademicYearDetailResponseSchema = okResponse(
  AcademicYearDetailSchema,
);
export type AcademicYearDetailResponse = z.infer<
  typeof AcademicYearDetailResponseSchema
>;

export const AcademicTermResponseSchema = okResponse(AcademicTermSchema);
export type AcademicTermResponse = z.infer<typeof AcademicTermResponseSchema>;
