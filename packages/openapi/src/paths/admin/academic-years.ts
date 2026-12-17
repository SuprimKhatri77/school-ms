import { registry } from "../../registry.ts";
import {
  AcademicTermBody,
  AcademicTermResponse,
  AcademicYearBody,
  AcademicYearDetailResponse,
  AcademicYearListResponse,
} from "../../schemas/academics/calendar.ts";
import { DeletedResponse } from "../../schemas/academics/common.ts";
import { errorResponse } from "../shared.ts";
import {
  adminErrors,
  idParam,
  jsonBody,
  jsonResponse,
  security,
} from "./shared.ts";

const yearParams = idParam("Academic year");
const termParams = idParam("Term");

const datesInvalid =
  "INVALID_DATES: the end date isn't after the start date; VALIDATION_FAILED: invalid body";

export function registerAcademicYearsPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/academic-years",
    tags: ["Academic calendar"],
    summary: "List academic years",
    description:
      "Every academic year, newest first, with how many terms each has. Not paged. Admins only.",
    security,
    responses: {
      200: jsonResponse(AcademicYearListResponse, "The academic years"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/academic-years",
    tags: ["Academic calendar"],
    summary: "Create an academic year",
    description:
      "Years can't overlap, and names are unique ignoring case. Admins only.",
    security,
    request: { body: jsonBody(AcademicYearBody) },
    responses: {
      201: jsonResponse(AcademicYearDetailResponse, "Academic year created"),
      400: errorResponse(datesInvalid),
      409: errorResponse(
        "ALREADY_EXISTS: the name is taken; DATES_OVERLAP: the dates overlap another year",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/academic-years/{id}",
    tags: ["Academic calendar"],
    summary: "Get an academic year",
    description: "The year with its terms, ordered by start date. Admins only.",
    security,
    request: { params: yearParams },
    responses: {
      200: jsonResponse(AcademicYearDetailResponse, "The academic year"),
      400: errorResponse("Invalid academic year ID"),
      404: errorResponse("NOT_FOUND"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/academic-years/{id}",
    tags: ["Academic calendar"],
    summary: "Replace an academic year",
    description:
      "The new dates must still contain every term of the year. Admins only.",
    security,
    request: { params: yearParams, body: jsonBody(AcademicYearBody) },
    responses: {
      200: jsonResponse(AcademicYearDetailResponse, "Academic year updated"),
      400: errorResponse(
        `${datesInvalid}; DATES_OUTSIDE_YEAR: a term would fall outside the year`,
      ),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse(
        "ALREADY_EXISTS: the name is taken; DATES_OVERLAP: the dates overlap another year",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/admin/academic-years/{id}",
    tags: ["Academic calendar"],
    summary: "Delete an academic year",
    description:
      "Deletes the year and its terms. A year that has sections or admission rounds can't be deleted. Admins only.",
    security,
    request: { params: yearParams },
    responses: {
      200: jsonResponse(DeletedResponse, "Academic year deleted"),
      400: errorResponse("Invalid academic year ID"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse("IN_USE: the year has sections or admission rounds"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/academic-years/{id}/make-current",
    tags: ["Academic calendar"],
    summary: "Make an academic year current",
    description:
      "Marks the year as the one the app shows by default and clears the flag on the previous one. Admins only.",
    security,
    request: { params: yearParams },
    responses: {
      200: jsonResponse(
        AcademicYearDetailResponse,
        "Academic year made current",
      ),
      400: errorResponse("Invalid academic year ID"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse(
        "ALREADY_EXISTS: another year was made current at the same moment; retry",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/academic-years/{id}/terms",
    tags: ["Academic calendar"],
    summary: "Add a term to an academic year",
    description:
      "The term must lie within the year and not overlap its other terms. Admins only.",
    security,
    request: { params: yearParams, body: jsonBody(AcademicTermBody) },
    responses: {
      201: jsonResponse(AcademicTermResponse, "Term created"),
      400: errorResponse(
        `${datesInvalid}; DATES_OUTSIDE_YEAR: the term isn't within the year`,
      ),
      404: errorResponse("NOT_FOUND: no such academic year"),
      409: errorResponse(
        "ALREADY_EXISTS: the year has a term with this name; DATES_OVERLAP: the dates overlap another term",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/academic-terms/{id}",
    tags: ["Academic calendar"],
    summary: "Replace a term",
    security,
    request: { params: termParams, body: jsonBody(AcademicTermBody) },
    responses: {
      200: jsonResponse(AcademicTermResponse, "Term updated"),
      400: errorResponse(
        `${datesInvalid}; DATES_OUTSIDE_YEAR: the term isn't within the year`,
      ),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse(
        "ALREADY_EXISTS: the year has a term with this name; DATES_OVERLAP: the dates overlap another term",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/admin/academic-terms/{id}",
    tags: ["Academic calendar"],
    summary: "Delete a term",
    description:
      "A term that has sections or admission rounds can't be deleted. Admins only.",
    security,
    request: { params: termParams },
    responses: {
      200: jsonResponse(DeletedResponse, "Term deleted"),
      400: errorResponse("Invalid term ID"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse("IN_USE: the term has sections or admission rounds"),
      ...adminErrors,
    },
  });
}
