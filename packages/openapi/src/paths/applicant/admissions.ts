import { registry } from "../../registry.ts";
import { DeletedResponse } from "../../schemas/academics/common.ts";
import {
  ApplicationDetailResponse,
  ApplicationListResponse,
  SaveApplicationBody,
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
      "Sends the draft in for a decision, once the round is open and the student name, date of birth, guardian name and phone, address and every required answer are filled in; otherwise VALIDATION_FAILED lists each missing one in errors (student_name, answers.<id>, ...). Answers to questions removed from the form since saving are dropped, and ones that no longer fit their question count as unanswered. A confirmation email is sent. Required documents aren't checked yet.",
    security,
    request: { params: applicationParams },
    responses: {
      200: jsonResponse(ApplicationDetailResponse, "Application submitted"),
      400: errorResponse(
        "VALIDATION_FAILED: required details or answers are missing (field errors)",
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
}
