import { z } from "zod";
import { createApiResponseSchema, PaginationMetaSchema } from "../api/response";
import { labelled } from "../validation/messages";

/** A calendar date, YYYY-MM-DD. */
export const DateSchema = z.iso.date();

/** A program or subject code: letters, digits and hyphens, stored upper-cased. */
export const ShortCodeSchema = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,19}$/, {
    error: labelled("can only contain letters, numbers and hyphens (up to 20)"),
  });

/** The envelope of a successful response carrying data. */
export const okResponse = <T extends z.ZodType>(data: T) =>
  createApiResponseSchema(data).extend({ success: z.literal(true) });

/** The envelope of a successful page of a list. */
export const pagedResponse = <T extends z.ZodType>(item: T) =>
  createApiResponseSchema(z.array(item)).extend({
    success: z.literal(true),
    meta: PaginationMetaSchema,
  });

/** The envelope of a successful delete, which carries no data. */
export const DeletedResponseSchema = createApiResponseSchema().extend({
  success: z.literal(true),
});

export type DeletedResponse = z.infer<typeof DeletedResponseSchema>;
