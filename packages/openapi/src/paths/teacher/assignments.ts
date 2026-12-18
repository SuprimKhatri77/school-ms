import { z } from "zod";
import { registry } from "../../registry.ts";
import { DeletedResponse } from "../../schemas/academics/common.ts";
import {
  AssignmentBody,
  CourseOverviewResponse,
  FileLinkResponse,
  TeacherAssignmentListResponse,
  TeacherAssignmentResponse,
  UploadAssignmentFileBody,
} from "../../schemas/assignments/teacher.ts";
import { idParam, jsonBody, jsonResponse, security } from "../admin/shared.ts";
import { errorResponse } from "../shared.ts";

const tags = ["Assignments"];

/** Errors every teacher route can answer. */
const signedInErrors = {
  401: errorResponse("Missing or invalid access token"),
  403: errorResponse("Not a teacher"),
  500: errorResponse("Internal server error"),
};

const who =
  "Only the course's teachers and its section's class teacher may use it; anyone else gets 404, like for one that doesn't exist. Times are in the school's time zone. Teachers only.";
const noCourse = "NOT_FOUND: no such course, or not the teacher's";
const noAssignment = "NOT_FOUND: no such assignment, or not the teacher's";
const noFile = "NOT_FOUND: no such assignment (or not the teacher's), or file";

const courseParams = idParam("Course");
const assignmentParams = idParam("Assignment");
const fileParams = z.object({
  id: z.uuid().openapi({ description: "Assignment ID" }),
  fileId: z.uuid().openapi({ description: "ID of a file on the assignment" }),
});
const assignmentPath = "/api/v1/teacher/assignments/{id}";
const filePath = `${assignmentPath}/files/{fileId}`;

const bodyErrors = {
  400: errorResponse(
    "Invalid ID, or VALIDATION_FAILED with field errors at the body's field names (e.g. late_penalty_percent, late_until_on, points)",
  ),
};

/** The teacher's side of assignments: write them, attach files, publish. */
export function registerTeacherAssignmentPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/teacher/courses/{id}",
    tags,
    summary: "Get a course",
    description: `The course with its subject, section, level, program, year, term and student count, for a page heading. ${who}`,
    security,
    request: { params: courseParams },
    responses: {
      200: jsonResponse(CourseOverviewResponse, "The course"),
      400: errorResponse("Invalid course ID"),
      404: errorResponse(noCourse),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/teacher/courses/{id}/assignments",
    tags,
    summary: "List a course's assignments",
    description: `The course's assignments, drafts included, with how many students submitted, were graded and had work returned. ${who}`,
    security,
    request: { params: courseParams },
    responses: {
      200: jsonResponse(TeacherAssignmentListResponse, "The assignments"),
      400: errorResponse("Invalid course ID"),
      404: errorResponse(noCourse),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/teacher/courses/{id}/assignments",
    tags,
    summary: "Create an assignment",
    description: `Creates a draft assignment that students don't see until it is published. points is optional (leave it out for feedback only); the penalty policy needs points and late_penalty_percent; late_until_on and late_until_time go together, after the due time, and only when late work is taken. ${who}`,
    security,
    request: { params: courseParams, body: jsonBody(AssignmentBody) },
    responses: {
      201: jsonResponse(TeacherAssignmentResponse, "Assignment created"),
      ...bodyErrors,
      404: errorResponse(noCourse),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: assignmentPath,
    tags,
    summary: "Get an assignment",
    description: `The assignment with its files, whether any student has started work (has_submissions) and the highest score given (max_score). ${who}`,
    security,
    request: { params: assignmentParams },
    responses: {
      200: jsonResponse(TeacherAssignmentResponse, "The assignment"),
      400: errorResponse("Invalid assignment ID"),
      404: errorResponse(noAssignment),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: assignmentPath,
    tags,
    summary: "Update an assignment",
    description: `Replaces the assignment's details: what is sent replaces what was saved, and what is left out (instructions, points, the late cutoff) is cleared. points can't go below the highest score already given, and can't be cleared once work is scored. Works on drafts and published assignments. ${who}`,
    security,
    request: { params: assignmentParams, body: jsonBody(AssignmentBody) },
    responses: {
      200: jsonResponse(TeacherAssignmentResponse, "Assignment updated"),
      ...bodyErrors,
      404: errorResponse(noAssignment),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: `${assignmentPath}/publish`,
    tags,
    summary: "Publish an assignment",
    description: `Makes a draft visible to the course's students. Publishing one that is already published changes nothing. ${who}`,
    security,
    request: { params: assignmentParams },
    responses: {
      200: jsonResponse(TeacherAssignmentResponse, "Assignment published"),
      400: errorResponse("Invalid assignment ID"),
      404: errorResponse(noAssignment),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: `${assignmentPath}/unpublish`,
    tags,
    summary: "Unpublish an assignment",
    description: `Hides a published assignment from students again. Refused once any student has started work on it. ${who}`,
    security,
    request: { params: assignmentParams },
    responses: {
      200: jsonResponse(TeacherAssignmentResponse, "Assignment unpublished"),
      400: errorResponse("Invalid assignment ID"),
      404: errorResponse(noAssignment),
      409: errorResponse("IN_USE: a student has started work on it"),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "delete",
    path: assignmentPath,
    tags,
    summary: "Delete an assignment",
    description: `Deletes the assignment and its files. Refused once any student has started work on it. ${who}`,
    security,
    request: { params: assignmentParams },
    responses: {
      200: jsonResponse(DeletedResponse, "Assignment deleted"),
      400: errorResponse("Invalid assignment ID"),
      404: errorResponse(noAssignment),
      409: errorResponse("IN_USE: a student has started work on it"),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: `${assignmentPath}/files`,
    tags,
    summary: "Attach a file to an assignment",
    description: `Uploads one file as multipart/form-data in a field named file. It must be a PDF, JPEG, PNG or WebP of at most 5 MB, checked by its content whatever its name says. The file is kept privately; its name is kept for showing, made safe. At most 10 files per assignment. At most 30 uploads an hour per account. The request may take up to 2 minutes. ${who}`,
    security,
    request: {
      params: assignmentParams,
      body: {
        content: {
          "multipart/form-data": { schema: UploadAssignmentFileBody },
        },
      },
    },
    responses: {
      201: jsonResponse(TeacherAssignmentResponse, "File attached"),
      400: errorResponse(
        "Invalid ID, or VALIDATION_FAILED at file: none sent, empty, over 5 MB, not a PDF/JPEG/PNG/WebP, unreadable, or the assignment already has 10 files",
      ),
      404: errorResponse(noAssignment),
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
    path: filePath,
    tags,
    summary: "Remove a file from an assignment",
    description: `Removes one file attached to the assignment. ${who}`,
    security,
    request: { params: fileParams },
    responses: {
      200: jsonResponse(TeacherAssignmentResponse, "File removed"),
      400: errorResponse("Invalid ID"),
      404: errorResponse(noFile),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: `${filePath}/link`,
    tags,
    summary: "Get a link to an assignment's file",
    description: `A signed link to the file, which works for 5 minutes. Open it right away rather than storing it. ${who}`,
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
}
