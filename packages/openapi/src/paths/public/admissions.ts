import { registry } from "../../registry.ts";
import {
  PublicAdmissionRoundDetailResponse,
  PublicAdmissionRoundListResponse,
} from "../../schemas/admissions/rounds.ts";
import { errorResponse } from "../shared.ts";
import { idParam, jsonResponse } from "../admin/shared.ts";

const tags = ["Admissions"];

/** The public side of admissions: no sign-in needed. */
export function registerPublicAdmissionPaths() {
  registry.registerPath({
    method: "get",
    path: "/api/v1/admission-rounds",
    tags,
    summary: "List open admission rounds (public)",
    description:
      "Published rounds that haven't closed, soonest opening first, at most 100. state is upcoming or open. Names only: no counts or internal IDs. No sign-in needed.",
    responses: {
      200: jsonResponse(PublicAdmissionRoundListResponse, "The rounds"),
      500: errorResponse("Internal server error"),
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/v1/admission-rounds/{id}",
    tags,
    summary: "Get an admission round (public)",
    description:
      "A published round that hasn't closed, with the questions and documents of its form. A draft or closed round is NOT_FOUND. No sign-in needed.",
    request: { params: idParam("Admission round") },
    responses: {
      200: jsonResponse(PublicAdmissionRoundDetailResponse, "The round"),
      400: errorResponse("Invalid round ID"),
      404: errorResponse("NOT_FOUND"),
      500: errorResponse("Internal server error"),
    },
  });
}
