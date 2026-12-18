import { registry } from "../../registry.ts";
import { DeletedResponse } from "../../schemas/academics/common.ts";
import { z } from "zod";
import {
  ApplicationDetailResponse,
  ApplicationListResponse,
  DocumentLinkResponse,
  SaveApplicationBody,
  UploadDocumentBody,
} from "../../schemas/admissions/applications.ts";
import { errorResponse } from "../shared.ts";
import { idParam, jsonBody, jsonResponse, security } from "../admin/shared.ts";

const tags = ["Admissions"];

/** Errors every signed-in applicant route can answer. */
const signedInErrors = {
  401: errorResponse("Missing or invalid access token"),
  500: errorResponse("Internal server error"),
};

const applicationParams = idParam("Application");
const documentParams = z.object({
  id: z.uuid().openapi({ description: "Application ID" }),
  documentId: z
    .uuid()
    .openapi({ description: "ID of a document on the round's form" }),
});
const documentPath = "/api/v1/applications/{id}/documents/{documentId}";
const notOnForm =
  "NOT_FOUND: no such application (or someone else's), or the document isn't on its round's form";
const notYours =
  "NOT_FOUND: no such application, or it is someone else's (never 403)";

/**
 * The applicant's side of admissions. Any signed-in user may use these, with
 * or without a role, and only ever sees or changes their own applications.
 */
export function registerApplicantAdmissionPaths() {
  registry.registerPath({
    method: "post",
    path: "/api/v1/admission-rounds/{id}/applications",
    tags,
    summary: "Start an application",
    description:
      "Starts the caller's draft application to a published round that is open today (opens_on to closes_on, both days included). If they already have one for this round it is returned with 200 instead. Starting one also gives the caller the applicant role, which is for where they land and for staff; the endpoints here don't need it. Signed-in users only.",
    security,
    request: { params: idParam("Admission round") },
    responses: {
      200: jsonResponse(
        ApplicationDetailResponse,
        "The application the caller already had",
      ),
      201: jsonResponse(ApplicationDetailResponse, "Application started"),
      400: errorResponse("Invalid round ID"),
      404: errorResponse("NOT_FOUND: no such round, or it isn't published"),
      409: errorResponse(
        "ROUND_NOT_OPEN: the round hasn't opened or has closed",
      ),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/applications",
    tags,
    summary: "List my applications",
    description:
      "The caller's applications, newest first, at most 50 (no paging). Signed-in users only.",
    security,
    responses: {
      200: jsonResponse(ApplicationListResponse, "The applications"),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/applications/{id}",
    tags,
    summary: "Get my application",
    description:
      "The application with its answers, its round's questions and documents, and its steps oldest first. Staff notes are never included. editable is true for a draft of a round that is open today; withdrawable for one waiting for a decision. Signed-in users only.",
    security,
    request: { params: applicationParams },
    responses: {
      200: jsonResponse(ApplicationDetailResponse, "The application"),
      400: errorResponse("Invalid application ID"),
      404: errorResponse(notYours),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/applications/{id}",
    tags,
    summary: "Save my draft",
    description:
      "Saves the draft: what is sent replaces what was saved, and what is left out is cleared. answers is keyed by question id; null or an empty string is unanswered. Each answer must fit its question: text up to 200 characters, long text up to 2000, a number up to 1e9 in size, a date as YYYY-MM-DD, one of a choice question's options exactly, true or false for yes/no. Unknown question ids are errors at answers.<id>. Required answers are checked on submit, not here. Only a draft of a round that is open today can be saved.",
    security,
    request: {
      params: applicationParams,
      body: jsonBody(SaveApplicationBody),
    },
    responses: {
      200: jsonResponse(ApplicationDetailResponse, "Draft saved"),
      400: errorResponse(
        "Invalid body, with field errors at the column names and answers.<id>",
      ),
      404: errorResponse(notYours),
      409: errorResponse(
        "APPLICATION_LOCKED: it was submitted or withdrawn, or the round isn't open",
      ),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/applications/{id}",
    tags,
    summary: "Delete my draft",
    description:
      "Deletes a draft application. Anything submitted stays, and can be withdrawn instead.",
    security,
    request: { params: applicationParams },
    responses: {
      200: jsonResponse(DeletedResponse, "Application deleted"),
      400: errorResponse("Invalid application ID"),
      404: errorResponse(notYours),
      409: errorResponse("APPLICATION_LOCKED: it isn't a draft"),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/applications/{id}/submit",
    tags,
    summary: "Submit my application",
    description:
      "Sends the draft in for a decision, once the round is open and the student name, date of birth, guardian name and phone, address, every required answer and a file for every required document are there; otherwise VALIDATION_FAILED lists each missing one in errors (student_name, answers.<id>, documents.<id>, ...). Answers to questions removed from the form since saving are dropped, and ones that no longer fit their question count as unanswered. A confirmation email is sent.",
    security,
    request: { params: applicationParams },
    responses: {
      200: jsonResponse(ApplicationDetailResponse, "Application submitted"),
      400: errorResponse(
        "VALIDATION_FAILED: required details, answers or documents are missing (field errors)",
      ),
      404: errorResponse(notYours),
      409: errorResponse(
        "APPLICATION_LOCKED: already submitted or withdrawn, or the round isn't open",
      ),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/applications/{id}/withdraw",
    tags,
    summary: "Withdraw my application",
    description:
      "Takes back an application that is submitted, shortlisted or waitlisted. Allowed after the round has closed. A decided or draft application can't be withdrawn.",
    security,
    request: { params: applicationParams },
    responses: {
      200: jsonResponse(ApplicationDetailResponse, "Application withdrawn"),
      400: errorResponse("Invalid application ID"),
      404: errorResponse(notYours),
      409: errorResponse(
        "APPLICATION_LOCKED: only an application waiting for a decision can be withdrawn",
      ),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: documentPath,
    tags,
    summary: "Upload a document",
    description:
      "Uploads the file for one of the round's documents as multipart/form-data in a field named file, replacing the one there. It must be a PDF, JPEG, PNG or WebP of at most 5 MB, checked by its content whatever its name says. The file is kept privately; its name is kept for showing, made safe. Only a draft of a round that is open today. At most 30 uploads an hour per account. The request may take up to 2 minutes.",
    security,
    request: {
      params: documentParams,
      body: {
        content: { "multipart/form-data": { schema: UploadDocumentBody } },
      },
    },
    responses: {
      200: jsonResponse(ApplicationDetailResponse, "Document uploaded"),
      400: errorResponse(
        "Invalid ID, or VALIDATION_FAILED at file: none sent, empty, over 5 MB, not a PDF/JPEG/PNG/WebP, or unreadable",
      ),
      404: errorResponse(notOnForm),
      409: errorResponse(
        "APPLICATION_LOCKED: it was submitted or withdrawn, or the round isn't open",
      ),
      413: errorResponse("PAYLOAD_TOO_LARGE: the request is far over 5 MB"),
      429: errorResponse("RATE_LIMITED: too many uploads this hour"),
      502: errorResponse(
        "STORAGE_UNAVAILABLE: the file storage failed; try again",
      ),
      503: errorResponse(
        "STORAGE_UNAVAILABLE: no file storage is set up on this server",
      ),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "delete",
    path: documentPath,
    tags,
    summary: "Remove an uploaded document",
    description:
      "Removes the file uploaded for one of the round's documents. Only a draft of a round that is open today.",
    security,
    request: { params: documentParams },
    responses: {
      200: jsonResponse(ApplicationDetailResponse, "Document removed"),
      400: errorResponse("Invalid ID"),
      404: errorResponse(`${notOnForm}, or no file is uploaded for it`),
      409: errorResponse(
        "APPLICATION_LOCKED: it was submitted or withdrawn, or the round isn't open",
      ),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: `${documentPath}/link`,
    tags,
    summary: "Get a link to an uploaded document",
    description:
      "A signed link to the file uploaded for the document, which works for 5 minutes. Open it right away rather than storing it. Allowed at any stage of the application.",
    security,
    request: { params: documentParams },
    responses: {
      200: jsonResponse(DocumentLinkResponse, "The link"),
      400: errorResponse("Invalid ID"),
      404: errorResponse(
        "NOT_FOUND: no such application (or someone else's), or no file is uploaded for the document",
      ),
      503: errorResponse(
        "STORAGE_UNAVAILABLE: no file storage is set up on this server",
      ),
      ...signedInErrors,
    },
  });
}
