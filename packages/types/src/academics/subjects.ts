import { z } from "zod";
import { okResponse, pagedResponse, ShortCodeSchema } from "./common";

export const SubjectSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string().optional(),
  /** Universities count credits; schools usually leave it out. */
  credit_hours: z.number().optional(),
  is_active: z.boolean(),
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
});

export type Subject = z.infer<typeof SubjectSchema>;

export const ListSubjectsQuerySchema = z.object({
  q: z.string().max(100).optional(),
  is_active: z.boolean().optional(),
  page: z.number().int().min(1).max(1000).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export type ListSubjectsQuery = z.infer<typeof ListSubjectsQuerySchema>;

/** Create or replace a subject. Leaving out is_active means active. */
export const SubjectBodySchema = z.object({
  code: ShortCodeSchema,
  name: z.string().trim().min(1).max(120),
  description: z.string().max(2000).optional(),
  // Stored with one decimal place, so 0.1 is the smallest value.
  credit_hours: z.number().min(0.1).max(999).optional(),
  is_active: z.boolean().optional(),
});

export type SubjectBody = z.infer<typeof SubjectBodySchema>;

export const SubjectResponseSchema = okResponse(SubjectSchema);
export type SubjectResponse = z.infer<typeof SubjectResponseSchema>;

export const SubjectListResponseSchema = pagedResponse(SubjectSchema);
export type SubjectListResponse = z.infer<typeof SubjectListResponseSchema>;
