import { registry } from "../../registry.ts";
import {
  InstitutionBody,
  InstitutionResponse,
} from "../../schemas/academics/institution.ts";
import { errorResponse } from "../shared.ts";
import { adminErrors, jsonBody, jsonResponse, security } from "./shared.ts";

export function registerInstitutionPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/institution",
    tags: ["Institution"],
    summary: "Get the institution (public)",
    description:
      "The institution's name, contact details, time zone and currency, for the website header. No sign-in needed.",
    responses: {
      200: jsonResponse(InstitutionResponse, "The institution"),
      404: errorResponse(
        "INSTITUTION_NOT_CONFIGURED: the settings haven't been saved yet",
      ),
      500: errorResponse("Internal server error"),
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/institution",
    tags: ["Institution"],
    summary: "Get the institution",
    description: "The same settings as the public route. Admins only.",
    security,
    responses: {
      200: jsonResponse(InstitutionResponse, "The institution"),
      404: errorResponse(
        "INSTITUTION_NOT_CONFIGURED: the settings haven't been saved yet",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/institution",
    tags: ["Institution"],
    summary: "Save the institution",
    description:
      "Creates the settings the first time and replaces them after; optional fields left out are cleared. The email is stored lower-cased. Admins only.",
    security,
    request: { body: jsonBody(InstitutionBody) },
    responses: {
      200: jsonResponse(InstitutionResponse, "Institution updated"),
      400: errorResponse(
        "VALIDATION_FAILED: for example an unknown time zone or currency",
      ),
      ...adminErrors,
    },
  });
}
