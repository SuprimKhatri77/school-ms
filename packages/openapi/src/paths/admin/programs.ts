import { registry } from "../../registry.ts";
import { DeletedResponse } from "../../schemas/academics/common.ts";
import {
  ProgramBody,
  ProgramDetailResponse,
  ProgramListResponse,
  SetCurriculumBody,
  SetProgramLevelsBody,
  UpdateProgramBody,
} from "../../schemas/academics/programs.ts";
import { errorResponse } from "../shared.ts";
import {
  adminErrors,
  idParam,
  jsonBody,
  jsonResponse,
  security,
} from "./shared.ts";

const params = idParam("Program");
const levelParams = idParam("Program level");

export function registerProgramsPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/programs",
    tags: ["Programs and subjects"],
    summary: "List programs",
    description:
      "Every program, active ones first, with its number of levels. Not paged. Admins only.",
    security,
    responses: {
      200: jsonResponse(ProgramListResponse, "The programs"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/v1/admin/programs",
    tags: ["Programs and subjects"],
    summary: "Create a program",
    description:
      "The code is stored upper-cased and must be unique. Levels, if given, are numbered from 1 in the order listed and must have different names. Leaving out is_active means active. Admins only.",
    security,
    request: { body: jsonBody(ProgramBody) },
    responses: {
      201: jsonResponse(ProgramDetailResponse, "Program created"),
      400: errorResponse("Invalid body or two levels share a name"),
      409: errorResponse("ALREADY_EXISTS: the code is taken"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admin/programs/{id}",
    tags: ["Programs and subjects"],
    summary: "Get a program",
    description:
      "The program with its levels in order, each with its curriculum.",
    security,
    request: { params },
    responses: {
      200: jsonResponse(ProgramDetailResponse, "The program"),
      400: errorResponse("Invalid program ID"),
      404: errorResponse("NOT_FOUND"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/programs/{id}",
    tags: ["Programs and subjects"],
    summary: "Replace a program's details",
    description:
      "Replaces every field except the levels, which have their own endpoint. Once a program has sections or admission rounds it can no longer switch between yearly and term-based. Admins only.",
    security,
    request: { params, body: jsonBody(UpdateProgramBody) },
    responses: {
      200: jsonResponse(ProgramDetailResponse, "Program updated"),
      400: errorResponse("Invalid program ID or body"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse(
        "ALREADY_EXISTS: the code is taken. ADVANCES_BY_LOCKED: the program has sections or admission rounds",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/api/v1/admin/programs/{id}",
    tags: ["Programs and subjects"],
    summary: "Delete a program",
    description:
      "Deletes the program with its levels and curricula. A program whose levels have sections or admission rounds can't be deleted. Admins only.",
    security,
    request: { params },
    responses: {
      200: jsonResponse(DeletedResponse, "Program deleted"),
      400: errorResponse("Invalid program ID"),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse("IN_USE: a level has sections or admission rounds"),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/programs/{id}/levels",
    tags: ["Programs and subjects"],
    summary: "Replace a program's levels",
    description:
      "Sets the ordered list of levels. A level with an id keeps its curriculum and sections and may be renamed or moved; one without an id is created; one left out is deleted with its curriculum. Names must differ ignoring case. Admins only.",
    security,
    request: { params, body: jsonBody(SetProgramLevelsBody) },
    responses: {
      200: jsonResponse(ProgramDetailResponse, "Levels updated"),
      400: errorResponse(
        "Invalid body, a repeated id or name, or INVALID_REFERENCE: a level isn't this program's",
      ),
      404: errorResponse("NOT_FOUND"),
      409: errorResponse(
        "IN_USE: a level you left out has sections or admission rounds",
      ),
      ...adminErrors,
    },
  });

  registry.registerPath({
    method: "put",
    path: "/api/v1/admin/program-levels/{id}/subjects",
    tags: ["Programs and subjects"],
    summary: "Replace a level's curriculum",
    description:
      "Sets the subjects taught at the level, each core or elective. An empty list clears the curriculum. Returns the level's program. Admins only.",
    security,
    request: { params: levelParams, body: jsonBody(SetCurriculumBody) },
    responses: {
      200: jsonResponse(ProgramDetailResponse, "Curriculum updated"),
      400: errorResponse(
        "Invalid body, a subject listed twice, or INVALID_REFERENCE: a subject doesn't exist",
      ),
      404: errorResponse("NOT_FOUND"),
      ...adminErrors,
    },
  });
}
