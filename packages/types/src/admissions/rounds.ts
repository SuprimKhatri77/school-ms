import { z } from "zod";
import { DateSchema, okResponse, pagedResponse } from "../academics/common";
import { RefSchema } from "../academics/sections";

/**
 * draft: not published. Once published, upcoming before opens_on, open from
 * opens_on to closes_on (both days included, in the institution's time zone),
 * closed after closes_on.
 */
export const RoundStateSchema = z.enum(["draft", "upcoming", "open", "closed"]);
export type RoundState = z.infer<typeof RoundStateSchema>;

export const FieldKindSchema = z.enum([
  "text",
  "long_text",
  "number",
  "date",
  "choice",
  "yes_no",
]);
export type FieldKind = z.infer<typeof FieldKindSchema>;

/** One time a round shows up in a list: where it admits, when, and how it's going. */
export const AdmissionRoundSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  program: RefSchema,
  level: RefSchema,
  year: RefSchema,
  term: RefSchema.nullable(),
  opens_on: DateSchema,
  closes_on: DateSchema,
  seats: z.number().int().nullable(),
  published_at: z.iso.datetime({ offset: true }).nullable(),
  state: RoundStateSchema,
  counts: z.object({
    /** Applications submitted and not withdrawn. */
    applied: z.number().int(),
    accepted: z.number().int(),
  }),
});
export type AdmissionRound = z.infer<typeof AdmissionRoundSchema>;

/** A question on a round's form. Options are listed for choice questions only. */
export const RoundFieldSchema = z.object({
  id: z.uuid(),
  position: z.number().int(),
  label: z.string(),
  help: z.string().nullable(),
  kind: FieldKindSchema,
  options: z.array(z.string()),
  required: z.boolean(),
});
export type RoundField = z.infer<typeof RoundFieldSchema>;

/** A file a round asks applicants for. */
export const RoundDocumentSchema = z.object({
  id: z.uuid(),
  position: z.number().int(),
  name: z.string(),
  help: z.string().nullable(),
  required: z.boolean(),
});
export type RoundDocument = z.infer<typeof RoundDocumentSchema>;

export const ApplicationStatusCountsSchema = z.object({
  draft: z.number().int(),
  submitted: z.number().int(),
  shortlisted: z.number().int(),
  waitlisted: z.number().int(),
  accepted: z.number().int(),
  rejected: z.number().int(),
  withdrawn: z.number().int(),
});
export type ApplicationStatusCounts = z.infer<
  typeof ApplicationStatusCountsSchema
>;

/**
 * A round with its form. Once people have applied the level, year and term
 * stay (has_applications), and once someone has submitted the form stays
 * (form_locked).
 */
export const AdmissionRoundDetailSchema = AdmissionRoundSchema.extend({
  description: z.string().nullable(),
  created_at: z.iso.datetime({ offset: true }),
  fields: z.array(RoundFieldSchema),
  documents: z.array(RoundDocumentSchema),
  status_counts: ApplicationStatusCountsSchema,
  has_applications: z.boolean(),
  form_locked: z.boolean(),
});
export type AdmissionRoundDetail = z.infer<typeof AdmissionRoundDetailSchema>;

export const ListAdmissionRoundsQuerySchema = z.object({
  year_id: z.uuid().optional(),
  page: z.number().int().min(1).max(1000).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});
export type ListAdmissionRoundsQuery = z.infer<
  typeof ListAdmissionRoundsQuerySchema
>;

/**
 * Create or replace a round. academic_term_id is required for term-based
 * programs and not allowed for yearly ones. closes_on can't be before
 * opens_on. Fields left out (description, seats) are cleared.
 */
export const AdmissionRoundBodySchema = z.object({
  program_level_id: z.uuid(),
  academic_year_id: z.uuid(),
  academic_term_id: z.uuid().optional(),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(4000).optional(),
  opens_on: DateSchema,
  closes_on: DateSchema,
  seats: z.number().int().min(1).max(10000).optional(),
});
export type AdmissionRoundBody = z.infer<typeof AdmissionRoundBodySchema>;

const HelpSchema = z.string().trim().max(300).optional();

/**
 * A question in the form body. Send id to edit an existing question in place;
 * leave it out to add one. options: 1 to 30 distinct choices (up to 80
 * characters each) for the choice kind, none for the others.
 */
export const RoundFieldBodySchema = z
  .object({
    id: z.uuid().optional(),
    label: z.string().trim().min(1).max(120),
    help: HelpSchema,
    kind: FieldKindSchema,
    options: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
    required: z.boolean(),
  })
  .superRefine((field, ctx) => {
    const options = field.options ?? [];
    if (field.kind === "choice") {
      if (options.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "A choice question needs at least 1 choice",
        });
      } else if (
        new Set(options.map((o) => o.toLowerCase())).size !== options.length
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "A question can't list the same choice twice",
        });
      }
    } else if (options.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Only a choice question has choices",
      });
    }
  });
export type RoundFieldBody = z.infer<typeof RoundFieldBodySchema>;

export const RoundDocumentBodySchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(120),
  help: HelpSchema,
  required: z.boolean(),
});
export type RoundDocumentBody = z.infer<typeof RoundDocumentBodySchema>;

/**
 * The round's whole form. Positions are the order of the lists. Items with an
 * id (of this round) are edited in place, items without are added, and items
 * left out are removed. Labels, and document names, are unique ignoring case.
 * Refused with FORM_LOCKED once someone has submitted an application.
 */
export const SetRoundFormBodySchema = z
  .object({
    fields: z.array(RoundFieldBodySchema).max(30),
    documents: z.array(RoundDocumentBodySchema).max(15),
  })
  .superRefine((form, ctx) => {
    const unique = (
      names: string[],
      key: "fields" | "documents",
      prop: "label" | "name",
      message: string,
    ) => {
      const seen = new Set<string>();
      names.forEach((name, i) => {
        const lower = name.toLowerCase();
        if (seen.has(lower)) {
          ctx.addIssue({ code: "custom", path: [key, i, prop], message });
        }
        seen.add(lower);
      });
    };
    unique(
      form.fields.map((f) => f.label),
      "fields",
      "label",
      "Two questions can't have the same label",
    );
    unique(
      form.documents.map((d) => d.name),
      "documents",
      "name",
      "Two documents can't have the same name",
    );
  });
export type SetRoundFormBody = z.infer<typeof SetRoundFormBodySchema>;

/** A published round as visitors see it: names only, no counts or other IDs. */
export const PublicAdmissionRoundSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  program: z.object({ name: z.string() }),
  level: z.object({ name: z.string() }),
  year: z.object({ name: z.string() }),
  term: z.object({ name: z.string() }).nullable(),
  opens_on: DateSchema,
  closes_on: DateSchema,
  seats: z.number().int().nullable(),
  state: z.enum(["upcoming", "open"]),
});
export type PublicAdmissionRound = z.infer<typeof PublicAdmissionRoundSchema>;

export const PublicFieldSchema = RoundFieldSchema.omit({ position: true });
export type PublicField = z.infer<typeof PublicFieldSchema>;

export const PublicDocumentSchema = RoundDocumentSchema.omit({
  position: true,
});
export type PublicDocument = z.infer<typeof PublicDocumentSchema>;

export const PublicAdmissionRoundDetailSchema =
  PublicAdmissionRoundSchema.extend({
    fields: z.array(PublicFieldSchema),
    documents: z.array(PublicDocumentSchema),
  });
export type PublicAdmissionRoundDetail = z.infer<
  typeof PublicAdmissionRoundDetailSchema
>;

export const AdmissionRoundListResponseSchema =
  pagedResponse(AdmissionRoundSchema);
export type AdmissionRoundListResponse = z.infer<
  typeof AdmissionRoundListResponseSchema
>;

export const AdmissionRoundDetailResponseSchema = okResponse(
  AdmissionRoundDetailSchema,
);
export type AdmissionRoundDetailResponse = z.infer<
  typeof AdmissionRoundDetailResponseSchema
>;

export const PublicAdmissionRoundListResponseSchema = okResponse(
  z.array(PublicAdmissionRoundSchema),
);
export type PublicAdmissionRoundListResponse = z.infer<
  typeof PublicAdmissionRoundListResponseSchema
>;

export const PublicAdmissionRoundDetailResponseSchema = okResponse(
  PublicAdmissionRoundDetailSchema,
);
export type PublicAdmissionRoundDetailResponse = z.infer<
  typeof PublicAdmissionRoundDetailResponseSchema
>;
