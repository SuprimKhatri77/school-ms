import { z } from "zod";
import { okResponse } from "./common";

export const InstitutionKindSchema = z.enum([
  "school",
  "college",
  "university",
]);
export type InstitutionKind = z.infer<typeof InstitutionKindSchema>;

/**
 * The calendar dates are shown and picked in: bs (Bikram Sambat, the default)
 * or ad (Gregorian). Dates are always sent to and from the API as Gregorian.
 */
export const CalendarSchema = z.enum(["bs", "ad"]);
export type Calendar = z.infer<typeof CalendarSchema>;

/**
 * An Area/Location time zone name (or UTC), the same rule as the API's: names
 * such as "Factory" or "EST5EDT" exist in Go but browsers reject them.
 */
export const IANA_ZONE_PATTERN =
  /^(?:UTC|(?:Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific|Etc)\/[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)*)$/;

/** The API refuses links with credentials in them ("https://user:pass@…"). */
function hasNoUserInfo(value: string): boolean {
  const url = new URL(value);
  return url.username === "" && url.password === "";
}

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
  calendar: CalendarSchema,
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
  /** An https link; http would be mixed content on the site. */
  website: z
    .url({ protocol: /^https$/ })
    .max(500)
    .refine(hasNoUserInfo, "Must not contain a user name or password")
    .optional(),
  /** An image on Cloudinary, the one image host the web app's CSP allows. */
  logo_url: z
    .url({ protocol: /^https$/, hostname: /^res\.cloudinary\.com$/ })
    .max(500)
    .refine(hasNoUserInfo, "Must not contain a user name or password")
    .refine((value) => new URL(value).port === "", "Must not name a port")
    .optional(),
  /** An IANA time zone, such as Asia/Kathmandu; the API checks it exists. */
  timezone: z.string().max(64).regex(IANA_ZONE_PATTERN),
  calendar: CalendarSchema,
  /** An ISO 4217 code, such as NPR; the API checks it exists. */
  currency: z.string().regex(/^[A-Z]{3}$/),
});

export type InstitutionBody = z.infer<typeof InstitutionBodySchema>;

export const InstitutionResponseSchema = okResponse(InstitutionSchema);
export type InstitutionResponse = z.infer<typeof InstitutionResponseSchema>;
