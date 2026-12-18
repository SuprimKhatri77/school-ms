import { z } from "zod";
import { registry } from "../../registry.ts";
import { DeletedResponse } from "../../schemas/academics/common.ts";
import {
  AdmissionRoundBody,
  AdmissionRoundDetailResponse,
  AdmissionRoundListResponse,
  SetRoundFormBody,
} from "../../schemas/admissions/rounds.ts";
import {
  AcceptApplicationBody,
  AddApplicationNoteBody,
  DecideApplicationBody,
  StaffApplicationDetailResponse,
  StaffApplicationListResponse,
} from "../../schemas/admissions/review.ts";
import { DocumentLinkResponse } from "../../schemas/admissions/applications.ts";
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
      "Replaces the round's details; description and seats left out are cleared. Once people have applied, the level, year and term can't change, and seats can't be fewer than the applicants already accepted (a field error on seats, code SEATS_TAKEN). The form has its own endpoint. Admins only.",
    security,
    request: { params: roundParams, body: jsonBody(AdmissionRoundBody) },
    responses: {
      200: jsonResponse(AdmissionRoundDetailResponse, "Round updated"),
      400: errorResponse(
        "Invalid ID or body; INVALID_DATES; TERM_MISMATCH; INVALID_REFERENCE; seats below the accepted count",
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

  registerReviewPaths();
}

const applicationParams = idParam("Application");
const staffDocumentParams = z.object({
  id: z.uuid().openapi({ description: "Application ID" }),
  documentId: z
    .uuid()
    .openapi({ description: "ID of a document on the round's form" }),
});
const notSubmitted =
  "NOT_FOUND: no such application, or it is still a draft (drafts are the applicant's own)";

function registerReviewPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/applications",
    tags,
    summary: "List applications to review",
    description:
      "A page of submitted applications, the longest waiting first. Drafts are never listed. round_id and status are optional. Admins only.",
    security,
    request: {
      query: z.object({
        round_id: z.uuid().optional(),
        status: z
          .enum([
            "submitted",
            "shortlisted",
            "waitlisted",
            "accepted",
            "rejected",
            "withdrawn",
          ])
          .optional(),
        page: z.coerce.number().int().min(1).max(1000).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      }),
    },
    responses: {
      200: jsonResponse(StaffApplicationListResponse, "A page of applications"),
      400: errorResponse("Invalid query parameters"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/applications/{id}",
    tags,
    summary: "Get an application to review",
    description:
      "The application with its answers, documents, every step and staff note, the enrollment once accepted, and the decisions open to it now. Admins only.",
    security,
    request: { params: applicationParams },
    responses: {
      200: jsonResponse(StaffApplicationDetailResponse, "The application"),
      400: errorResponse("Invalid application ID"),
      404: errorResponse(notSubmitted),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/applications/{id}/documents/{documentId}/link",
    tags,
    summary: "Get a link to an applicant's document",
    description:
      "A signed link to the file uploaded for the document, which works for 5 minutes. Open it right away rather than storing it. Admins only.",
    security,
    request: { params: staffDocumentParams },
    responses: {
      200: jsonResponse(DocumentLinkResponse, "The link"),
      400: errorResponse("Invalid ID"),
      404: errorResponse(
        "NOT_FOUND: no such submitted application, or no file is uploaded for the document",
      ),
      503: errorResponse(
        "STORAGE_UNAVAILABLE: no file storage is set up on this server",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/applications/{id}/notes",
    tags,
    summary: "Add a staff note to an application",
    description:
      "Records a note in the application's history. Applicants never see notes, in the app or in emails. Admins only.",
    security,
    request: {
      params: applicationParams,
      body: jsonBody(AddApplicationNoteBody),
    },
    responses: {
      201: jsonResponse(StaffApplicationDetailResponse, "Note added"),
      400: errorResponse("Invalid ID or body; a blank note"),
      404: errorResponse(notSubmitted),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/applications/{id}/decision",
    tags,
    summary: "Shortlist, waitlist or reject an application",
    description:
      "A submitted application can be shortlisted, waitlisted or rejected; a shortlisted one waitlisted or rejected; a waitlisted one shortlisted or rejected. Rejecting is final. The note, if any, is for staff only. The applicant is emailed. Admins only.",
    security,
    request: {
      params: applicationParams,
      body: jsonBody(DecideApplicationBody),
    },
    responses: {
      200: jsonResponse(StaffApplicationDetailResponse, "Decision recorded"),
      400: errorResponse("Invalid ID or body"),
      404: errorResponse(notSubmitted),
      409: errorResponse(
        "APPLICATION_LOCKED: the decision isn't open to it (already in that status, a final decision, or withdrawn)",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/applications/{id}/accept",
    tags,
    summary: "Accept an application into a section",
    description:
      "In one step: checks the round has a free seat and the section has room, makes the applicant's account a student, and enrolls it in the section (a section of the round's level, year and term), from today or from the first day of the section's term or year if that is later. The applicant's current sign-ins pick up the new role on their next request, and they are emailed. Submitted, shortlisted and waitlisted applications can be accepted. Admins only.",
    security,
    request: {
      params: applicationParams,
      body: jsonBody(AcceptApplicationBody),
    },
    responses: {
      200: jsonResponse(StaffApplicationDetailResponse, "Application accepted"),
      400: errorResponse(
        "Invalid ID or body; a section that doesn't exist (field section_id); SECTION_NOT_IN_ROUND",
      ),
      404: errorResponse(notSubmitted),
      409: errorResponse(
        "APPLICATION_LOCKED; ROUND_FULL: every seat is taken; SECTION_FULL; ALREADY_ENROLLED: the student is already in a section of the program for the period; ALREADY_EXISTS: the roll number is taken in the section",
      ),
      ...adminErrors,
    },
  });
}
