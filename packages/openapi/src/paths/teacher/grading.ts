import { z } from "zod";
import { registry } from "../../registry.ts";
import {
  GradeBody,
  ReturnedWorkResponse,
  ReturnWorkBody,
  StudentWorkListResponse,
  StudentWorkResponse,
} from "../../schemas/assignments/grading.ts";
import { FileLinkResponse } from "../../schemas/assignments/teacher.ts";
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
  "Only the course's teachers and its section's class teacher may use it; anyone else gets 404, like for one that doesn't exist. Grades are private until the work is returned. Teachers only.";
const noAssignment = "NOT_FOUND: no such assignment, or not the teacher's";
const noWork =
  "NOT_FOUND: no such assignment (or not the teacher's), or the student has no part in it";
const noFile =
  "NOT_FOUND: no such assignment or student (or not the teacher's), or file";

const assignmentParams = idParam("Assignment");
const workParams = z.object({
  id: z.uuid().openapi({ description: "Assignment ID" }),
  studentId: z.uuid().openapi({ description: "Student ID" }),
});
const fileParams = workParams.extend({
  fileId: z
    .uuid()
    .openapi({ description: "ID of a file in the student's work" }),
});

const assignmentPath = "/api/v1/teacher/assignments/{id}";
const workPath = `${assignmentPath}/work`;
const studentPath = `${workPath}/{studentId}`;

const lockedLate =
  "SUBMISSION_LOCKED: the work is missing and can still be handed in";

/** The teacher's side of grading: see the work, grade it, return it. */
export function registerTeacherGradingPaths() {
  registry.registerPath({
    method: "get",
    path: workPath,
    tags,
    summary: "List the students' work on an assignment",
    description: `One line for every active student of the section, plus anyone who left the section but has work here (enrolled is false). status is not_handed_in, handed_in (waiting for a grade), graded (not yet returned) or returned. final_score is the score after the late penalty. ${who}`,
    security,
    request: { params: assignmentParams },
    responses: {
      200: jsonResponse(StudentWorkListResponse, "The students' work"),
      400: errorResponse("Invalid assignment ID"),
      404: errorResponse(noAssignment),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: studentPath,
    tags,
    summary: "Get one student's work",
    description: `The student's work to grade. body and files are filled only when the work is handed in; a draft stays the student's. can_grade is true when the work is handed in or the time to hand it in is over. ${who}`,
    security,
    request: { params: workParams },
    responses: {
      200: jsonResponse(StudentWorkResponse, "The student's work"),
      400: errorResponse("Invalid ID"),
      404: errorResponse(noWork),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: `${studentPath}/files/{fileId}/link`,
    tags,
    summary: "Get a link to a file in a student's work",
    description: `A signed link to a file of handed-in work, which works for 5 minutes. Open it right away rather than storing it. Files of a draft are not available. ${who}`,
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
    path: `${studentPath}/grade`,
    tags,
    summary: "Grade a student's work",
    description: `Saves the score and feedback; what is sent replaces what was saved. The student doesn't see it until it is returned. Changing a grade that was already returned shows at once, and the student is emailed again only when the score changes. Missing work can be graded once the time to hand it in is over. ${who}`,
    security,
    request: { params: workParams, body: jsonBody(GradeBody) },
    responses: {
      200: jsonResponse(StudentWorkResponse, "Work graded"),
      400: errorResponse(
        "Invalid ID, or VALIDATION_FAILED with field errors at score (required for a scored assignment, at most its points, not allowed for an unscored one, at most 2 decimals) or feedback",
      ),
      404: errorResponse(noWork),
      409: errorResponse(lockedLate),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: `${studentPath}/return`,
    tags,
    summary: "Return one student's grade",
    description: `Shows the grade to the student and emails them (the score, not the feedback text). Returning work that is already returned changes nothing. ${who}`,
    security,
    request: { params: workParams },
    responses: {
      200: jsonResponse(StudentWorkResponse, "Grade returned"),
      400: errorResponse("Invalid ID"),
      404: errorResponse(noWork),
      409: errorResponse("SUBMISSION_LOCKED: the work is not graded yet"),
      ...signedInErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: `${assignmentPath}/return`,
    tags,
    summary: "Return graded work in bulk",
    description: `Returns the graded work of the given students, or of everyone with a graded, unreturned grade when student_ids is left out. Each student is emailed (the score, not the feedback text). returned counts the grades returned now. ${who}`,
    security,
    request: { params: assignmentParams, body: jsonBody(ReturnWorkBody) },
    responses: {
      200: jsonResponse(ReturnedWorkResponse, "Grades returned"),
      400: errorResponse(
        "Invalid ID, or VALIDATION_FAILED at student_ids (empty, over 500, or not IDs)",
      ),
      404: errorResponse(noAssignment),
      ...signedInErrors,
    },
  });
}
