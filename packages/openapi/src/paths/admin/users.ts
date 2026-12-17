import { z } from "zod";
import { UserRoleSchema } from "@repo/types";
import { registry } from "../../registry.ts";
import { schemas } from "../../schemas/index.ts";
import { errorResponse } from "../shared.ts";

const adminOnly = {
  401: errorResponse("Missing or invalid access token"),
  403: errorResponse("Not an admin"),
  500: errorResponse("Internal server error"),
};

const userIdParam = z.object({
  id: z.uuid().openapi({ description: "User ID" }),
});

export function registerAdminUserPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/users",
    tags: ["Users and access"],
    summary: "List users",
    description:
      "A page of users, newest first. Search matches name or email; role filters to users holding that role. Admins only.",
    security: [{ accessTokenCookie: [] }],
    request: {
      query: z.object({
        q: z.string().max(100).optional(),
        role: UserRoleSchema.optional(),
        page: z.coerce.number().int().min(1).max(1000).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      }),
    },
    responses: {
      200: {
        description: "A page of users",
        content: {
          "application/json": { schema: schemas.AdminUserListResponse },
        },
      },
      400: errorResponse("Invalid query parameters"),
      ...adminOnly,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/users/{id}",
    tags: ["Users and access"],
    summary: "Get a user",
    description:
      "One user with their 50 most recent role changes. Admins only.",
    security: [{ accessTokenCookie: [] }],
    request: { params: userIdParam },
    responses: {
      200: {
        description: "The user",
        content: {
          "application/json": { schema: schemas.AdminUserDetailResponse },
        },
      },
      400: errorResponse("Invalid user ID"),
      404: errorResponse("User not found"),
      ...adminOnly,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/users/{id}/roles",
    tags: ["Users and access"],
    summary: "Set a user's roles",
    description:
      "Replaces the user's roles with the given set. Admins can change every role except admin and superadmin, which only a superadmin can grant or remove. There is always at least one superadmin. The user's access tokens are revoked so the change applies on their next request.",
    security: [{ accessTokenCookie: [] }],
    request: {
      params: userIdParam,
      body: {
        content: {
          "application/json": { schema: schemas.SetUserRolesBodySchema },
        },
      },
    },
    responses: {
      200: {
        description: "Roles updated",
        content: {
          "application/json": { schema: schemas.AdminUserDetailResponse },
        },
      },
      400: errorResponse("Invalid user ID or body"),
      403: errorResponse(
        "Not an admin, or ROLE_CHANGE_FORBIDDEN: only a superadmin can change admin roles",
      ),
      404: errorResponse("User not found"),
      409: errorResponse("LAST_SUPERADMIN: would remove the last superadmin"),
      401: errorResponse("Missing or invalid access token"),
      500: errorResponse("Internal server error"),
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/users/{id}/permissions",
    tags: ["Users and access"],
    summary: "Set a user's permissions",
    description:
      "Replaces the user's permissions with the given set. Superadmins only. impersonate can only be given to admins (superadmins have it anyway). Removing it ends the impersonations the user has running.",
    security: [{ accessTokenCookie: [] }],
    request: {
      params: userIdParam,
      body: {
        content: {
          "application/json": { schema: schemas.SetUserPermissionsBodySchema },
        },
      },
    },
    responses: {
      200: {
        description: "Permissions updated",
        content: {
          "application/json": { schema: schemas.AdminUserDetailResponse },
        },
      },
      400: errorResponse(
        "Invalid user ID or body, or PERMISSION_REQUIRES_ADMIN: impersonate is for admins",
      ),
      401: errorResponse("Missing or invalid access token"),
      403: errorResponse("Not a superadmin"),
      404: errorResponse("User not found"),
      500: errorResponse("Internal server error"),
    },
  });
}
