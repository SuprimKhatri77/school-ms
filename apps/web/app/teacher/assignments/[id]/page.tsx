import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getDateSettings } from "@/lib/dates/settings";
import { AssignmentDetailView } from "@/modules/teacher/components/assignment-detail";
import {
  getAssignmentWork,
  getCourseOverview,
  getTeacherAssignment,
} from "@/modules/teacher/data";

type Props = { params: Promise<{ id: string }> };

/** The assignment, or null for an id that isn't one (the API would answer 400). */
async function loadAssignment(params: Props["params"]) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return null;
  return getTeacherAssignment(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const assignment = await loadAssignment(params);
  return { title: assignment?.title ?? "Assignment" };
}

export default async function AssignmentPage({ params }: Props) {
  await requireUser(ROLE_RULES["/teacher"]);
  const assignment = await loadAssignment(params);
  if (!assignment) notFound();
  const [course, settings, work] = await Promise.all([
    getCourseOverview(assignment.course_id),
    getDateSettings(),
    // A draft has no work: students can't see it.
    assignment.published_at ? getAssignmentWork(assignment.id) : null,
  ]);
  if (!course) notFound();
  return (
    <AssignmentDetailView
      assignment={assignment}
      courseName={course.subject.name}
      work={work}
      settings={settings}
    />
  );
}
