import {
  AdminUserDetailResponseSchema,
  AdminUserListResponseSchema,
  SetUserPermissionsBodySchema as SetUserPermissionsBodySchemaBase,
  SetUserRolesBodySchema as SetUserRolesBodySchemaBase,
} from "@repo/types";

const exampleUser = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  name: "Jane Doe",
  email: "jane@example.com",
  roles: ["teacher" as const],
  permissions: [],
  email_verified: true,
  created_at: "2026-09-01T08:00:00Z",
};

export const SetUserRolesBodySchema = SetUserRolesBodySchemaBase.openapi(
  "SetUserRolesBody",
  { example: { roles: ["guardian", "teacher"] } },
);

export const SetUserPermissionsBodySchema =
  SetUserPermissionsBodySchemaBase.openapi("SetUserPermissionsBody", {
    example: { permissions: ["impersonate"] },
  });

export const AdminUserListResponse = AdminUserListResponseSchema.openapi(
  "AdminUserListResponse",
  {
    example: {
      success: true,
      message: "Users",
      data: [exampleUser],
      meta: { total: 1, total_pages: 1, page: 1, limit: 20, offset: 0 },
    },
  },
);

export const AdminUserDetailResponse = AdminUserDetailResponseSchema.openapi(
  "AdminUserDetailResponse",
  {
    example: {
      success: true,
      message: "User",
      data: {
        ...exampleUser,
        role_events: [
          {
            id: "7d2f6c1e-9a7b-4f3e-8b1a-2c3d4e5f6a7b",
            role: "teacher",
            action: "granted",
            actor_id: "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed",
            actor_name: "Admin User",
            created_at: "2026-09-01T08:00:00Z",
          },
        ],
        permission_events: [],
      },
    },
  },
);
