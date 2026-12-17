import { z } from "zod";
import { registry } from "../../registry.ts";
import { DeletedResponse } from "../../schemas/academics/common.ts";
import {
  SubjectBody,
  SubjectListResponse,
  SubjectResponse,
} from "../../schemas/academics/subjects.ts";
import { errorResponse } from "../shared.ts";
import {
  adminErrors,
  idParam,
  jsonBody,
  jsonResponse,
  security,
} from "./shared.ts";

const params = idParam("Subject");

export function registerSubjectPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/subjects",
    tags: ["Programs and subjects"],
    summary: "List subjects",
    description:
      "A page of subjects ordered by code. Search matches code or name. Admins only.",
    security,
    request: {
      query: z.object({
        q: z.string().max(100).optional(),
        is_active: z.enum(["true", "false"]).optional(),
        page: z.coerce.number().int().min(1).max(1000).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      }),
    },
    responses: {
      200: jsonResponse(SubjectListResponse, "A page of subjects"),
      400: errorResponse("Invalid query parameters"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/subjects",
    tags: ["Programs and subjects"],
    summary: "Create a subject",
    description:
      "The code is stored upper-cased and must be unique. Leaving out is_active means active. Admins only.",
    security,
    request: { body: jsonBody(SubjectBody) },
    responses: {
      201: jsonResponse(SubjectResponse, "Subject created"),
      400: errorResponse("Invalid body"),
      409: errorResponse("ALREADY_EXISTS: the code is taken"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/subjects/{id}",
    tags: ["Programs and subjects"],
    summary: "Get a subject",
    security,
    request: { params },
    responses: {
      200: jsonResponse(SubjectResponse, "The subject"),
      400: errorResponse("Invalid subject ID"),
      404: errorResponse("NOT_FOUND"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/subjects/{id}",
    tags: ["Programs and subjects"],
    summary: "Replace a subject",
    description:
      "Replaces every field; optional ones left out are cleared. Admins only.",
    security,
    request: { params, body: jsonBody(SubjectBody) },
    responses: {
      200: jsonResponse(SubjectResponse, "Subject updated"),
      400: errorResponse("Invalid subject ID or body"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse("ALREADY_EXISTS: the code is taken"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/admin/subjects/{id}",
    tags: ["Programs and subjects"],
    summary: "Delete a subject",
    description:
      "Only a subject no curriculum or course uses can be deleted; mark a used one inactive instead. Admins only.",
    security,
    request: { params },
    responses: {
      200: jsonResponse(DeletedResponse, "Subject deleted"),
      400: errorResponse("Invalid subject ID"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse("IN_USE: a curriculum or course uses the subject"),
      ...adminErrors,
    },
  });
}
