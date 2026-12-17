import { z } from "zod";
import { createApiResponseSchema, PaginationMetaSchema } from "../api/response";
import { UserRoleSchema } from "./user";

/**
 * Abilities granted to individual users on top of their roles. impersonate
 * lets an admin view the app as another user, read-only; superadmins have it
 * without a grant.
 */
export const PermissionSchema = z.enum(["impersonate"]);

export type Permission = z.infer<typeof PermissionSchema>;

/** A row in the admin user list. */
export const AdminUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  roles: z.array(UserRoleSchema),
  permissions: z.array(PermissionSchema),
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

export const PermissionEventSchema = z.object({
  id: z.uuid(),
  permission: PermissionSchema,
  action: z.enum(["granted", "revoked"]),
  actor_id: z.uuid().optional(),
  actor_name: z.string().optional(),
  created_at: z.iso.datetime({ offset: true }),
});

export type PermissionEvent = z.infer<typeof PermissionEventSchema>;

/** One user in the admin area, with their recent role and permission changes. */
export const AdminUserDetailSchema = AdminUserSchema.extend({
  role_events: z.array(RoleEventSchema),
  permission_events: z.array(PermissionEventSchema),
});

export type AdminUserDetail = z.infer<typeof AdminUserDetailSchema>;

export const ListUsersQuerySchema = z.object({
  q: z.string().max(100).optional(),
  role: UserRoleSchema.optional(),
  page: z.number().int().min(1).max(1000).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export type ListUsersQuery = z.infer<typeof ListUsersQuerySchema>;

/** The user's complete set of roles after the change. */
export const SetUserRolesBodySchema = z.object({
  roles: z.array(UserRoleSchema).max(6),
});

export type SetUserRolesBody = z.infer<typeof SetUserRolesBodySchema>;

/** The user's complete set of permissions after the change. */
export const SetUserPermissionsBodySchema = z.object({
  permissions: z.array(PermissionSchema).max(1),
});

export type SetUserPermissionsBody = z.infer<
  typeof SetUserPermissionsBodySchema
>;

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
