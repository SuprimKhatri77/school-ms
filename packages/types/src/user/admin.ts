import { z } from "zod";
import { createApiResponseSchema, PaginationMetaSchema } from "../api/response";
import { UserRoleSchema } from "./user";

/** A row in the admin user list. */
export const AdminUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  roles: z.array(UserRoleSchema),
  image_url: z.url().optional(),
  email_verified: z.boolean(),
  created_at: z.iso.datetime({ offset: true }),
});

export type AdminUser = z.infer<typeof AdminUserSchema>;

export const RoleEventSchema = z.object({
  id: z.uuid(),
  role: UserRoleSchema,
  action: z.enum(["granted", "revoked"]),
  actor_id: z.uuid().optional(),
  actor_name: z.string().optional(),
  created_at: z.iso.datetime({ offset: true }),
});

export type RoleEvent = z.infer<typeof RoleEventSchema>;

/** One user in the admin area, with their recent role changes. */
export const AdminUserDetailSchema = AdminUserSchema.extend({
  role_events: z.array(RoleEventSchema),
});

export type AdminUserDetail = z.infer<typeof AdminUserDetailSchema>;

export const ListUsersQuerySchema = z.object({
  q: z.string().max(100).optional(),
  role: UserRoleSchema.optional(),
  page: z.number().int().min(1).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export type ListUsersQuery = z.infer<typeof ListUsersQuerySchema>;

/** The user's complete set of roles after the change. */
export const SetUserRolesBodySchema = z.object({
  roles: z.array(UserRoleSchema).max(6),
});

export type SetUserRolesBody = z.infer<typeof SetUserRolesBodySchema>;

export const AdminUserListResponseSchema = createApiResponseSchema(
  z.array(AdminUserSchema),
).extend({
  success: z.literal(true),
  meta: PaginationMetaSchema,
});

export type AdminUserListResponse = z.infer<typeof AdminUserListResponseSchema>;

export const AdminUserDetailResponseSchema = createApiResponseSchema(
  AdminUserDetailSchema,
).extend({
  success: z.literal(true),
});

export type AdminUserDetailResponse = z.infer<
  typeof AdminUserDetailResponseSchema
>;
