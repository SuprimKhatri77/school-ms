import { z } from "zod";
import { registry } from "../../registry.ts";
import { DeletedResponse } from "../../schemas/academics/common.ts";
import {
  AdmissionRoundBody,
  AdmissionRoundDetailResponse,
  AdmissionRoundListResponse,
  SetRoundFormBody,
} from "../../schemas/admissions/rounds.ts";
import { errorResponse } from "../shared.ts";
import {
  adminErrors,
  idParam,
  jsonBody,
  jsonResponse,
  security,
} from "./shared.ts";

const roundParams = idParam("Admission round");
const tags = ["Admissions"];

export function registerAdmissionPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/admission-rounds",
    tags,
    summary: "List admission rounds",
    description:
      "A page of rounds, newest opening date first, then by title. year_id is optional. state is draft, upcoming, open or closed; counts.applied covers submitted applications that weren't withdrawn. Admins only.",
    security,
    request: {
      query: z.object({
        year_id: z.uuid().optional(),
        page: z.coerce.number().int().min(1).max(1000).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      }),
    },
    responses: {
      200: jsonResponse(AdmissionRoundListResponse, "A page of rounds"),
      400: errorResponse("Invalid query parameters"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/admission-rounds",
    tags,
    summary: "Create an admission round",
    description:
      "Creates a draft round for one level in one academic year. Term-based programs need academic_term_id, a term of the same year; yearly programs must leave it out. closes_on can't be before opens_on. Publish it to open it to applicants. Admins only.",
    security,
    request: { body: jsonBody(AdmissionRoundBody) },
    responses: {
      201: jsonResponse(AdmissionRoundDetailResponse, "Round created"),
      400: errorResponse(
        "Invalid body; INVALID_DATES; TERM_MISMATCH; INVALID_REFERENCE: a level or year that doesn't exist",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/admission-rounds/{id}",
    tags,
    summary: "Get an admission round",
    description:
      "The round with its form, application counts by status, has_applications and form_locked. Admins only.",
    security,
    request: { params: roundParams },
    responses: {
      200: jsonResponse(AdmissionRoundDetailResponse, "The round"),
      400: errorResponse("Invalid round ID"),
      404: errorResponse("NOT_FOUND"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/admission-rounds/{id}",
    tags,
    summary: "Update an admission round",
    description:
      "Replaces the round's details; description and seats left out are cleared. Once people have applied, the level, year and term can't change. The form has its own endpoint. Admins only.",
    security,
    request: { params: roundParams, body: jsonBody(AdmissionRoundBody) },
    responses: {
      200: jsonResponse(AdmissionRoundDetailResponse, "Round updated"),
      400: errorResponse(
        "Invalid ID or body; INVALID_DATES; TERM_MISMATCH; INVALID_REFERENCE",
      ),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse(
        "ROUND_PERIOD_LOCKED: people have applied, so the level, year and term can't change",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/admin/admission-rounds/{id}",
    tags,
    summary: "Delete an admission round",
    description:
      "Deletes the round and its form. A round that anyone has applied to, drafts and withdrawn applications included, can't be deleted. Admins only.",
    security,
    request: { params: roundParams },
    responses: {
      200: jsonResponse(DeletedResponse, "Round deleted"),
      400: errorResponse("Invalid round ID"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse("IN_USE: people have applied to the round"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/admission-rounds/{id}/publish",
    tags,
    summary: "Publish an admission round",
    description:
      "Makes the round public: it shows to visitors from its opening date until its closing date. Publishing a published round changes nothing. Admins only.",
    security,
    request: { params: roundParams },
    responses: {
      200: jsonResponse(AdmissionRoundDetailResponse, "Round published"),
      400: errorResponse("Invalid round ID"),
      404: errorResponse("NOT_FOUND"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/admission-rounds/{id}/unpublish",
    tags,
    summary: "Unpublish an admission round",
    description:
      "Returns the round to a draft. A round with any application stays published. Admins only.",
    security,
    request: { params: roundParams },
    responses: {
      200: jsonResponse(AdmissionRoundDetailResponse, "Round unpublished"),
      400: errorResponse("Invalid round ID"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse("IN_USE: people have applied to the round"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/admission-rounds/{id}/form",
    tags,
    summary: "Set an admission round's form",
    description:
      "Replaces the round's questions (at most 30) and documents (at most 15), in the order sent. Items with an id are edited in place, items without are added, items left out are removed. A choice question has 1 to 30 distinct options; other kinds have none. Labels, and document names, are unique ignoring case; problems are reported per item, with fields like fields[2].options. Once someone has submitted an application the form can't change. Admins only.",
    security,
    request: { params: roundParams, body: jsonBody(SetRoundFormBody) },
    responses: {
      200: jsonResponse(AdmissionRoundDetailResponse, "Form updated"),
      400: errorResponse(
        "Invalid ID or body; INVALID_REFERENCE: an id that isn't one of this round's",
      ),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse(
        "FORM_LOCKED: someone has applied, so the form can't change any more",
      ),
      ...adminErrors,
    },
  });
}
