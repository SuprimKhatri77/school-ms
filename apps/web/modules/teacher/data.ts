import {
  getApiV1TeacherAssignmentsById,
  getApiV1TeacherAssignmentsByIdWork,
  getApiV1TeacherAssignmentsByIdWorkByStudentId,
  getApiV1TeacherCoursesById,
  getApiV1TeacherCoursesByIdAssignments,
  getApiV1TeacherCoursesByIdStudents,
} from "@repo/api-client/server";
import type {
  CourseOverview,
  CourseStudent,
  StudentWork,
  StudentWorkSummary,
  TeacherAssignment,
  TeacherAssignmentSummary,
} from "@repo/types";
import { cache } from "react";
import { z } from "zod";
import { createServerApiClient } from "@/lib/api/server-client";
import { apiDataOrNull } from "@/lib/api/server-data";

/** A course with what its page heading needs, or null if there's none. */
export const getCourseOverview = cache(
  async (id: string): Promise<CourseOverview | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1TeacherCoursesById({ client, cache: "no-store", path: { id } }),
    )) as CourseOverview | null;
  },
);

/** A course's assignments, drafts included, or null if there's no course. */
export const getCourseAssignments = cache(
  async (id: string): Promise<TeacherAssignmentSummary[] | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1TeacherCoursesByIdAssignments({
        client,
        cache: "no-store",
        path: { id },
      }),
    )) as TeacherAssignmentSummary[] | null;
  },
);

/** A course's roster, or null if there's no course. */
export const getCourseStudents = cache(
  async (id: string): Promise<CourseStudent[] | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1TeacherCoursesByIdStudents({
        client,
        cache: "no-store",
        path: { id },
      }),
    )) as CourseStudent[] | null;
  },
);

/** An assignment as its teachers see it, or null if there's none. */
export const getTeacherAssignment = cache(
  async (id: string): Promise<TeacherAssignment | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1TeacherAssignmentsById({
        client,
        cache: "no-store",
        path: { id },
      }),
    )) as TeacherAssignment | null;
  },
);

/** Every student's work on an assignment, or null if there's no assignment. */
export const getAssignmentWork = cache(
  async (id: string): Promise<StudentWorkSummary[] | null> => {
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1TeacherAssignmentsByIdWork({
        client,
        cache: "no-store",
        path: { id },
      }),
    )) as StudentWorkSummary[] | null;
  },
);

/** One student's work, or null if there's none (or an id that isn't one). */
export const getStudentWork = cache(
  async (id: string, studentId: string): Promise<StudentWork | null> => {
    if (!z.uuid().safeParse(studentId).success) return null;
    const client = await createServerApiClient();
    return (await apiDataOrNull(
      getApiV1TeacherAssignmentsByIdWorkByStudentId({
        client,
        cache: "no-store",
        path: { id, studentId },
      }),
    )) as StudentWork | null;
  },
);
