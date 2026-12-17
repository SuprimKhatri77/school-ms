import { z } from "zod";
import { labelled } from "../validation/messages";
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

/*
 * A failed URL check doesn't stop the parse, so the refinements below still
 * run on text that isn't a URL. They pass it: the URL check has already
 * reported it.
 */

/** The API refuses links with credentials in them ("https://user:pass@…"). */
function hasNoUserInfo(value: string): boolean {
  if (!URL.canParse(value)) return true;
  const url = new URL(value);
  return url.username === "" && url.password === "";
}

/** Whether a link leaves the port to its scheme. */
function hasNoPort(value: string): boolean {
  return !URL.canParse(value) || new URL(value).port === "";
}

const noUserInfo = {
  error: labelled("must not contain a user name or password"),
};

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
    .url({ protocol: /^https$/, error: labelled("must be an https:// link") })
    .max(500)
    .refine(hasNoUserInfo, noUserInfo)
    .optional(),
  /** An image on Cloudinary, the one image host the web app's CSP allows. */
  logo_url: z
    .url({
      protocol: /^https$/,
      hostname: /^res\.cloudinary\.com$/,
      error: labelled("must be an image uploaded to res.cloudinary.com"),
    })
    .max(500)
    .refine(hasNoUserInfo, noUserInfo)
    .refine(hasNoPort, {
      error: labelled("must not name a port"),
    })
    .optional(),
  /** An IANA time zone, such as Asia/Kathmandu; the API checks it exists. */
  timezone: z
    .string()
    .max(64)
    .regex(IANA_ZONE_PATTERN, {
      error: labelled("must be a time zone such as Asia/Kathmandu"),
    }),
  calendar: CalendarSchema,
  /** An ISO 4217 code, such as NPR; the API checks it exists. */
  currency: z.string().regex(/^[A-Z]{3}$/, {
    error: labelled("must be a currency code such as NPR"),
  }),
});

export type InstitutionBody = z.infer<typeof InstitutionBodySchema>;

export const InstitutionResponseSchema = okResponse(InstitutionSchema);
export type InstitutionResponse = z.infer<typeof InstitutionResponseSchema>;
