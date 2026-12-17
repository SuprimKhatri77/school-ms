import { registry } from "../../registry.ts";
import { schemas } from "../../schemas/index.ts";
import { errorResponse } from "../shared.ts";

export function registerRegisterPath() {
  registry.registerPath({
    method: "post",
    path: "/api/v1/auth/register",
    tags: ["Authentication"],
    summary: "Register a new user",
    description:
      "Creates a new member account and emails a link to verify the address. It doesn't log the user in: login is refused until the email is verified. The answer is the same when the address already has an account, so this can't be used to find out who has one; the owner gets an email instead (a new verification link if they never verified).",
    request: {
      body: {
        content: {
          "application/json": { schema: schemas.RegisterBodySchema },
        },
      },
    },
    responses: {
      201: {
        description:
          "Registration accepted; an email is on its way to the address",
        content: {
          "application/json": { schema: schemas.AuthSuccessResponse },
        },
      },
      400: errorResponse("Validation failed"),
      413: errorResponse("Request body is too large"),
      429: errorResponse("Too many registration attempts"),
      500: errorResponse("Internal server error"),
    },
  });
}
