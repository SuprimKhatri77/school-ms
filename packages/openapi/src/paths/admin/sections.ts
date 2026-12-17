import { z } from "zod";
import { EnrollmentStatusSchema } from "@repo/types";
import { registry } from "../../registry.ts";
import { DeletedResponse } from "../../schemas/academics/common.ts";
import {
  AddCourseBody,
  CreateSectionBody,
  EnrollBody,
  EnrollmentListResponse,
  EnrollmentResponse,
  SectionDetailResponse,
  SectionListResponse,
  SetCourseTeachersBody,
  UpdateEnrollmentBody,
  UpdateSectionBody,
} from "../../schemas/academics/sections.ts";
import { errorResponse } from "../shared.ts";
import {
  adminErrors,
  idParam,
  jsonBody,
  jsonResponse,
  security,
} from "./shared.ts";

const sectionParams = idParam("Section");
const courseParams = idParam("Course");
const enrollmentParams = idParam("Enrollment");

export function registerSectionsPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/sections",
    tags: ["Sections and enrollment"],
    summary: "List sections",
    description:
      "A page of sections, newest academic year first, then by program, level, term and name. Every filter is optional. Admins only.",
    security,
    request: {
      query: z.object({
        academic_year_id: z.uuid().optional(),
        academic_term_id: z.uuid().optional(),
        program_id: z.uuid().optional(),
        program_level_id: z.uuid().optional(),
        page: z.coerce.number().int().min(1).max(1000).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      }),
    },
    responses: {
      200: jsonResponse(SectionListResponse, "A page of sections"),
      400: errorResponse("Invalid query parameters"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/sections",
    tags: ["Sections and enrollment"],
    summary: "Create a section",
    description:
      "Creates a section with a course for every subject in its level's curriculum. Term-based programs need academic_term_id, a term of the same year; yearly programs must leave it out. The class teacher must hold the teacher role. Admins only.",
    security,
    request: { body: jsonBody(CreateSectionBody) },
    responses: {
      201: jsonResponse(SectionDetailResponse, "Section created"),
      400: errorResponse(
        "Invalid body; TERM_MISMATCH; NOT_A_TEACHER; INVALID_REFERENCE: a level, year, term or user that doesn't exist",
      ),
      409: errorResponse(
        "ALREADY_EXISTS: the level has a section with this name for the period",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/sections/{id}",
    tags: ["Sections and enrollment"],
    summary: "Get a section",
    description:
      "The section with its courses and their teachers. Admins only.",
    security,
    request: { params: sectionParams },
    responses: {
      200: jsonResponse(SectionDetailResponse, "The section"),
      400: errorResponse("Invalid section ID"),
      404: errorResponse("NOT_FOUND"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/sections/{id}",
    tags: ["Sections and enrollment"],
    summary: "Update a section",
    description:
      "Replaces the name, class teacher and capacity; fields left out are cleared. The level, year and term never change. Admins only.",
    security,
    request: { params: sectionParams, body: jsonBody(UpdateSectionBody) },
    responses: {
      200: jsonResponse(SectionDetailResponse, "Section updated"),
      400: errorResponse("Invalid section ID or body; NOT_A_TEACHER"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse(
        "ALREADY_EXISTS: name taken; SECTION_FULL: more students are enrolled than the new capacity",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/admin/sections/{id}",
    tags: ["Sections and enrollment"],
    summary: "Delete a section",
    description:
      "Deletes a section and its courses. A section with any enrollment, past or present, can't be deleted. Admins only.",
    security,
    request: { params: sectionParams },
    responses: {
      200: jsonResponse(DeletedResponse, "Section deleted"),
      400: errorResponse("Invalid section ID"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse("IN_USE: the section has enrollments"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/sections/{id}/courses",
    tags: ["Sections and enrollment"],
    summary: "Add a course to a section",
    description:
      "Adds a subject beyond the curriculum, such as an elective only this section offers. Admins only.",
    security,
    request: { params: sectionParams, body: jsonBody(AddCourseBody) },
    responses: {
      201: jsonResponse(SectionDetailResponse, "Course added"),
      400: errorResponse(
        "Invalid ID or body; INVALID_REFERENCE: no such subject",
      ),
      404: errorResponse("NOT_FOUND: no such section"),
      409: errorResponse(
        "ALREADY_EXISTS: the section already has this subject",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/admin/courses/{id}",
    tags: ["Sections and enrollment"],
    summary: "Delete a course",
    description: "Removes a course and its teacher assignments. Admins only.",
    security,
    request: { params: courseParams },
    responses: {
      200: jsonResponse(DeletedResponse, "Course deleted"),
      400: errorResponse("Invalid course ID"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse("IN_USE: records depend on the course"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/courses/{id}/teachers",
    tags: ["Sections and enrollment"],
    summary: "Set a course's teachers",
    description:
      "Replaces who teaches the course. Each must hold the teacher role; an empty list removes them all. Answers with the course's section. Admins only.",
    security,
    request: { params: courseParams, body: jsonBody(SetCourseTeachersBody) },
    responses: {
      200: jsonResponse(SectionDetailResponse, "Teachers updated"),
      400: errorResponse(
        "Invalid ID or body; a teacher listed twice; NOT_A_TEACHER; INVALID_REFERENCE: no such user",
      ),
      404: errorResponse("NOT_FOUND: no such course"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/sections/{id}/enrollments",
    tags: ["Sections and enrollment"],
    summary: "List a section's enrollments",
    description:
      "Every enrollment in the section, active ones first, then by roll number and name. Admins only.",
    security,
    request: {
      params: sectionParams,
      query: z.object({ status: EnrollmentStatusSchema.optional() }),
    },
    responses: {
      200: jsonResponse(EnrollmentListResponse, "The section's enrollments"),
      400: errorResponse("Invalid section ID or status"),
      404: errorResponse("NOT_FOUND"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/sections/{id}/enrollments",
    tags: ["Sections and enrollment"],
    summary: "Enroll a student",
    description:
      "Puts a student (a user with the student role) in the section. A student has one active enrollment per program and period. enrolled_on defaults to today where the institution is. Admins only.",
    security,
    request: { params: sectionParams, body: jsonBody(EnrollBody) },
    responses: {
      201: jsonResponse(EnrollmentResponse, "Student enrolled"),
      400: errorResponse(
        "Invalid ID or body; NOT_A_STUDENT; INVALID_REFERENCE: no such user",
      ),
      404: errorResponse("NOT_FOUND: no such section"),
      409: errorResponse(
        "SECTION_FULL; ALREADY_ENROLLED: in this section, or another of the program for the same period; ALREADY_EXISTS: roll number taken",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/enrollments/{id}",
    tags: ["Sections and enrollment"],
    summary: "Update an enrollment",
    description:
      "Changes the status and roll number. Ending an enrollment records ended_on (today by default, or the date it already ended); making it active again clears it, if the section has room. Admins only.",
    security,
    request: { params: enrollmentParams, body: jsonBody(UpdateEnrollmentBody) },
    responses: {
      200: jsonResponse(EnrollmentResponse, "Enrollment updated"),
      400: errorResponse("Invalid ID or body; INVALID_DATES"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse(
        "SECTION_FULL; ALREADY_ENROLLED: active elsewhere in the program for the period; ALREADY_EXISTS: roll number taken",
      ),
      ...adminErrors,
    },
  });
}
