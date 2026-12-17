import { z } from "zod";
import { registry } from "../../registry.ts";
import { schemas } from "../../schemas/index.ts";
import {
  ImpersonationListResponse,
  ImpersonationSessionResponse,
  StartImpersonationBody,
} from "../../schemas/impersonation.ts";
import { errorResponse } from "../shared.ts";
import { adminErrors, jsonBody, jsonResponse, security } from "./shared.ts";

export function registerImpersonationPaths() {
  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/impersonations",
    tags: ["Impersonation"],
    summary: "Start viewing the app as another user",
    description:
      "For support: reproduce what a user sees. Superadmins can always impersonate; admins need the impersonate permission. Nobody can impersonate a superadmin, and only a superadmin can impersonate an admin. Sets a 15-minute impersonation token as the access cookie and keeps the caller's refresh token, so the caller's own access returns when it ends. While it lasts every write is refused with 403 IMPERSONATION_READ_ONLY, except stopping it. Starting another ends the caller's previous one. Every start is recorded with its reason.",
    security,
    request: { body: jsonBody(StartImpersonationBody) },
    responses: {
      201: jsonResponse(ImpersonationSessionResponse, "Impersonation started"),
      400: errorResponse(
        "Invalid body, or IMPERSONATION_NOT_ALLOWED: the caller picked themselves",
      ),
      403: errorResponse(
        "FORBIDDEN: no permission to impersonate, or IMPERSONATION_NOT_ALLOWED: the user ranks too high",
      ),
      404: errorResponse("USER_NOT_FOUND"),
      401: adminErrors[401],
      500: adminErrors[500],
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/impersonations",
    tags: ["Impersonation"],
    summary: "List impersonations",
    description:
      "The audit of impersonations, newest first. Superadmins see everyone's; admins with the impersonate permission see only their own.",
    security,
    request: {
      query: z.object({
        actor_id: z.uuid().optional(),
        target_id: z.uuid().optional(),
        page: z.coerce.number().int().min(1).max(1000).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      }),
    },
    responses: {
      200: jsonResponse(ImpersonationListResponse, "A page of impersonations"),
      400: errorResponse("Invalid query parameters"),
      403: errorResponse("Not allowed to see impersonations"),
      401: adminErrors[401],
      500: adminErrors[500],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/impersonation/stop",
    tags: ["Impersonation"],
    summary: "Stop the current impersonation",
    description:
      "Ends the impersonation the access token belongs to and removes that token, so the next request refreshes into the impersonator's own access. The only write an impersonation token may make. Stopping one that already ended is harmless.",
    security,
    responses: {
      200: jsonResponse(schemas.AuthSuccessResponse, "Impersonation ended"),
      400: errorResponse("NOT_IMPERSONATING"),
      401: errorResponse("Missing or invalid access token"),
      500: errorResponse("Internal server error"),
    },
  });
}
