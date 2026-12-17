import { z } from "zod";
import { registry } from "../../registry.ts";
import {
  CourseStudentListResponse,
  StudentEnrollmentListResponse,
  TeacherCourseListResponse,
} from "../../schemas/academics/teaching.ts";
import { errorResponse } from "../shared.ts";
import { idParam, jsonResponse, security } from "./shared.ts";

const signedIn = (role: string) => ({
  401: errorResponse("Missing or invalid access token"),
  403: errorResponse(`Not a ${role}`),
  500: errorResponse("Internal server error"),
});

export function registerTeachingPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/teacher/courses",
    tags: ["Teaching"],
    summary: "List my courses",
    description:
      "The courses the signed-in teacher teaches in the given academic year, or the current one when none is given (every year if none is current). Teachers only.",
    security,
    request: { query: z.object({ academic_year_id: z.uuid().optional() }) },
    responses: {
      200: jsonResponse(TeacherCourseListResponse, "The teacher's courses"),
      400: errorResponse("Invalid academic year ID"),
      ...signedIn("teacher"),
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/teacher/courses/{id}/students",
    tags: ["Teaching"],
    summary: "List a course's students",
    description:
      "The active students of a course the signed-in teacher teaches or is class teacher for. Any other course answers 404, like one that doesn't exist. Teachers only.",
    security,
    request: { params: idParam("Course") },
    responses: {
      200: jsonResponse(CourseStudentListResponse, "The course's students"),
      400: errorResponse("Invalid course ID"),
      404: errorResponse("NOT_FOUND: no such course, or not the teacher's"),
      ...signedIn("teacher"),
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/student/enrollments",
    tags: ["Student"],
    summary: "List my enrollments",
    description:
      "The signed-in student's enrollments, newest first, each with its courses and their teachers. Students only.",
    security,
    responses: {
      200: jsonResponse(
        StudentEnrollmentListResponse,
        "The student's enrollments",
      ),
      ...signedIn("student"),
    },
  });
}
