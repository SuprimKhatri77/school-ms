import { z } from "zod";
import { okResponse } from "./common";

export const InstitutionKindSchema = z.enum([
  "school",
  "college",
  "university",
]);
export type InstitutionKind = z.infer<typeof InstitutionKindSchema>;

export const InstitutionSchema = z.object({
  name: z.string(),
  short_name: z.string().optional(),
  kind: InstitutionKindSchema,
  email: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  website: z.string().optional(),
  logo_url: z.string().optional(),
  /** An IANA zone name such as Asia/Kathmandu. */
  timezone: z.string(),
  /** An ISO 4217 code such as NPR. */
  currency: z.string(),
  updated_at: z.iso.datetime({ offset: true }),
});

export type Institution = z.infer<typeof InstitutionSchema>;

/** Replace the institution's settings; optional fields left out are cleared. */
export const InstitutionBodySchema = z.object({
  name: z.string().trim().min(1).max(200),
  short_name: z.string().max(50).optional(),
  kind: InstitutionKindSchema,
  email: z.email().max(254).optional(),
  phone: z.string().max(30).optional(),
  address: z.string().max(500).optional(),
  website: z
    .url({ protocol: /^https?$/ })
    .max(500)
    .optional(),
  logo_url: z
    .url({ protocol: /^https?$/ })
    .max(500)
    .optional(),
  /** An IANA time zone, such as Asia/Kathmandu; the API checks it exists. */
  timezone: z.string().min(1),
  /** An ISO 4217 code, such as NPR; the API checks it exists. */
  currency: z.string().regex(/^[A-Z]{3}$/),
});

export type InstitutionBody = z.infer<typeof InstitutionBodySchema>;

export const InstitutionResponseSchema = okResponse(InstitutionSchema);
export type InstitutionResponse = z.infer<typeof InstitutionResponseSchema>;
