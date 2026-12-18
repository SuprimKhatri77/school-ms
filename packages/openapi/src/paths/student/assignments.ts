import { z } from "zod";
import { registry } from "../../registry.ts";
import { FileLinkResponse } from "../../schemas/assignments/teacher.ts";
import {
  SaveSubmissionBody,
  StudentAssignmentListResponse,
  StudentAssignmentResponse,
  UploadSubmissionFileBody,
} from "../../schemas/assignments/student.ts";
import { idParam, jsonBody, jsonResponse, security } from "../admin/shared.ts";
import { errorResponse } from "../shared.ts";

const tags = ["Assignments"];

/** Errors every student route can answer. */
const signedInErrors = {
  401: errorResponse("Missing or invalid access token"),
  403: errorResponse("Not a student"),
  500: errorResponse("Internal server error"),
};

const who =
  "Students only. A student sees an assignment only when it is published and they are actively enrolled in its course's section; anyone else gets 404, like for one that doesn't exist. Times are in the school's time zone.";

const rules =
  "The work window comes from the server clock: open until the due time, late after it while late work is taken (late_policy other than none, before late_until), closed after that. The text and files can change only while the work is not handed in, isn't being marked and the window isn't closed (can_edit). Handing in locks it. To hand in again, take it back (unsubmit, only before the due time) then submit again. One late submission is allowed when late work is taken, and it can't be taken back after the due time.";

const statuses =
  "status is none (not started), draft (saved, not handed in), submitted (handed in, being marked) or returned (the teacher returned the grade). A grade shows only once the work is returned.";

const noAssignment =
  "NOT_FOUND: no such assignment, a draft, or not enrolled in its section";
const noFile = "NOT_FOUND: no such assignment (as above), or file";
const locked =
  "SUBMISSION_LOCKED: handed in (take it back first), being marked, or the window is closed";

const assignmentParams = idParam("Assignment");
const fileParams = z.object({
  id: z.uuid().openapi({ description: "Assignment ID" }),
  fileId: z.uuid().openapi({ description: "ID of a file" }),
});
const assignmentPath = "/api/v1/student/assignments/{id}";
const submissionPath = `${assignmentPath}/submission`;
const submissionFilePath = `${submissionPath}/files/{fileId}`;

/** The student's side of assignments: read them, write work, hand it in. */
export function registerStudentAssignmentPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/student/assignments",
    tags,
    summary: "List my assignments",
    description: `The published assignments of the courses the student is actively enrolled in, soonest due first, each with the state of their work. ${statuses} ${who}`,
    security,
    responses: {
      200: jsonResponse(StudentAssignmentListResponse, "The assignments"),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: assignmentPath,
    tags,
    summary: "Get an assignment",
    description: `The assignment with the teacher's files and the student's own work, including what they can do with it now (can_edit, can_submit, can_unsubmit). ${statuses} ${who}`,
    security,
    request: { params: assignmentParams },
    responses: {
      200: jsonResponse(StudentAssignmentResponse, "The assignment"),
      400: errorResponse("Invalid assignment ID"),
      404: errorResponse(noAssignment),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: `${assignmentPath}/files/{fileId}/link`,
    tags,
    summary: "Get a link to the teacher's file",
    description: `A signed link to a file the teacher attached to the assignment, which works for 5 minutes. Open it right away rather than storing it. ${who}`,
    security,
    request: { params: fileParams },
    responses: {
      200: jsonResponse(FileLinkResponse, "The link"),
      400: errorResponse("Invalid ID"),
      404: errorResponse(noFile),
      503: errorResponse(
        "STORAGE_UNAVAILABLE: no file storage is set up on this server",
      ),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: submissionPath,
    tags,
    summary: "Save my work",
    description: `Saves the text of the student's work as a draft; what is sent replaces what was saved. It doesn't hand it in. ${rules} ${who}`,
    security,
    request: { params: assignmentParams, body: jsonBody(SaveSubmissionBody) },
    responses: {
      200: jsonResponse(StudentAssignmentResponse, "Work saved"),
      400: errorResponse(
        "Invalid ID, or VALIDATION_FAILED at body (over 20000 characters)",
      ),
      404: errorResponse(noAssignment),
      409: errorResponse(locked),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: `${submissionPath}/files`,
    tags,
    summary: "Attach a file to my work",
    description: `Uploads one file as multipart/form-data in a field named file. It must be a PDF, JPEG, PNG or WebP of at most 5 MB, checked by its content whatever its name says. The file is kept privately; its name is kept for showing, made safe. At most 5 files per submission. At most 30 uploads an hour per account. The request may take up to 2 minutes. ${rules} ${who}`,
    security,
    request: {
      params: assignmentParams,
      body: {
        content: {
          "multipart/form-data": { schema: UploadSubmissionFileBody },
        },
      },
    },
    responses: {
      201: jsonResponse(StudentAssignmentResponse, "File attached"),
      400: errorResponse(
        "Invalid ID, or VALIDATION_FAILED at file: none sent, empty, over 5 MB, not a PDF/JPEG/PNG/WebP, unreadable, or the submission already has 5 files",
      ),
      404: errorResponse(noAssignment),
      409: errorResponse(locked),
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
    path: submissionFilePath,
    tags,
    summary: "Remove a file from my work",
    description: `Removes one file the student attached to their work. ${rules} ${who}`,
    security,
    request: { params: fileParams },
    responses: {
      200: jsonResponse(StudentAssignmentResponse, "File removed"),
      400: errorResponse("Invalid ID"),
      404: errorResponse(noFile),
      409: errorResponse(locked),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: `${submissionFilePath}/link`,
    tags,
    summary: "Get a link to a file of my work",
    description: `A signed link to a file the student attached to their work, which works for 5 minutes. Open it right away rather than storing it. ${who}`,
    security,
    request: { params: fileParams },
    responses: {
      200: jsonResponse(FileLinkResponse, "The link"),
      400: errorResponse("Invalid ID"),
      404: errorResponse(noFile),
      503: errorResponse(
        "STORAGE_UNAVAILABLE: no file storage is set up on this server",
      ),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: `${submissionPath}/submit`,
    tags,
    summary: "Hand in my work",
    description: `Hands in the saved work; it needs text or at least one file. It then can't be changed until it is taken back. Handing in after the due time, while late work is taken, marks it late. ${rules} ${statuses} ${who}`,
    security,
    request: { params: assignmentParams },
    responses: {
      200: jsonResponse(StudentAssignmentResponse, "Work handed in"),
      400: errorResponse(
        "Invalid ID, or VALIDATION_FAILED at body: neither text nor a file",
      ),
      404: errorResponse(noAssignment),
      409: errorResponse(locked),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: `${submissionPath}/unsubmit`,
    tags,
    summary: "Take my work back",
    description: `Takes handed-in work back to a draft so it can be changed. Only before the due time and while it isn't being marked; after the due time it can't be taken back. ${rules} ${who}`,
    security,
    request: { params: assignmentParams },
    responses: {
      200: jsonResponse(StudentAssignmentResponse, "Work taken back"),
      400: errorResponse("Invalid assignment ID"),
      404: errorResponse(noAssignment),
      409: errorResponse(
        "SUBMISSION_LOCKED: not handed in, being marked, or the due time has passed",
      ),
      ...signedInErrors,
    },
  });
}
