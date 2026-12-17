import { z } from "zod";

// Mirrors ValidRoles in the API's constants/roles.go and the users_roles_known
// constraint, so change all three together. A user holds any number of these;
// none means a signed-up account with no access yet.
export const UserRoleSchema = z.enum([
  "admin",
  "applicant",
  "guardian",
  "student",
  "superadmin",
  "teacher",
]);

export type UserRole = z.infer<typeof UserRoleSchema>;

export const UserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  roles: z.array(UserRoleSchema),
  image_url: z.url().optional(),
});

export type User = z.infer<typeof UserSchema>;
