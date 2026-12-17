import { z } from "zod";
import { errorResponse } from "../shared.ts";

/** Errors every /admin route can answer. */
export const adminErrors = {
  401: errorResponse("Missing or invalid access token"),
  403: errorResponse("Not an admin"),
  500: errorResponse("Internal server error"),
};

/** The :id path parameter, described as the given record's ID. */
export const idParam = (record: string) =>
  z.object({ id: z.uuid().openapi({ description: `${record} ID` }) });

/** Every /admin, /teacher and /student route needs the access token cookie. */
export const security = [{ accessTokenCookie: [] }];

/** A JSON response with the given schema. */
export const jsonResponse = (schema: z.ZodType, description: string) => ({
  description,
  content: { "application/json": { schema } },
});

/** A JSON request body with the given schema. */
export const jsonBody = (schema: z.ZodType) => ({
  content: { "application/json": { schema } },
});
