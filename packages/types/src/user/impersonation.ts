import { z } from "zod";
import { createApiResponseSchema, PaginationMetaSchema } from "../api/response";

export const StartImpersonationBodySchema = z.object({
  user_id: z.uuid(),
  /** Why, for the audit: usually the problem the user reported. */
  reason: z.string().trim().min(3).max(500),
});

export type StartImpersonationBody = z.infer<
  typeof StartImpersonationBodySchema
>;

const PersonSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
});

/**
 * One impersonation, as the audit keeps it. active: running; ended: see
 * end_reason; expired: ran its full 15 minutes.
 *
 * end_reason: stopped (Stop, logging out, or going back to one's own account),
 * replaced (the impersonator started another), permission_revoked (the
 * impersonator lost impersonate), roles_changed (either user's roles changed),
 * sessions_revoked (either user logged out everywhere or reset their password).
 */
export const ImpersonationSessionSchema = z.object({
  id: z.uuid(),
  actor: PersonSchema,
  target: PersonSchema,
  reason: z.string(),
  status: z.enum(["active", "ended", "expired"]),
  started_at: z.iso.datetime({ offset: true }),
  expires_at: z.iso.datetime({ offset: true }),
  ended_at: z.iso.datetime({ offset: true }).optional(),
  end_reason: z
    .enum([
      "stopped",
      "replaced",
      "permission_revoked",
      "roles_changed",
      "sessions_revoked",
    ])
    .optional(),
  ip: z.string().optional(),
  user_agent: z.string().optional(),
});

export type ImpersonationSession = z.infer<typeof ImpersonationSessionSchema>;

export const ListImpersonationsQuerySchema = z.object({
  actor_id: z.uuid().optional(),
  target_id: z.uuid().optional(),
  page: z.number().int().min(1).max(1000).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export type ListImpersonationsQuery = z.infer<
  typeof ListImpersonationsQuerySchema
>;

export const ImpersonationSessionResponseSchema = createApiResponseSchema(
  ImpersonationSessionSchema,
).extend({ success: z.literal(true) });

export type ImpersonationSessionResponse = z.infer<
  typeof ImpersonationSessionResponseSchema
>;

export const ImpersonationListResponseSchema = createApiResponseSchema(
  z.array(ImpersonationSessionSchema),
).extend({
  success: z.literal(true),
  meta: PaginationMetaSchema,
});

export type ImpersonationListResponse = z.infer<
  typeof ImpersonationListResponseSchema
>;
