import { DeletedResponseSchema } from "@repo/types";

export const DeletedResponse = DeletedResponseSchema.openapi(
  "DeletedResponse",
  { example: { success: true, message: "Subject deleted" } },
);
