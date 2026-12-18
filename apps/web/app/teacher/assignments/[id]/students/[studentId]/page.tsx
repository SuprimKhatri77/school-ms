import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getDateSettings } from "@/lib/dates/settings";
import { StudentWorkDetailView } from "@/modules/teacher/components/student-work-detail";
import {
  getAssignmentWork,
  getStudentWork,
  getTeacherAssignment,
} from "@/modules/teacher/data";

type Props = { params: Promise<{ id: string; studentId: string }> };

// getTeacherAssignment and getStudentWork are cached per request, so the page
// reuses these.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, studentId } = await params;
  if (!z.uuid().safeParse(id).success) return { title: "Student's work" };
  const assignment = await getTeacherAssignment(id);
  if (!assignment?.published_at) return { title: "Student's work" };
  const work = await getStudentWork(id, studentId);
  return {
    title:
      assignment && work
        ? `${work.student.name} · ${assignment.title}`
        : "Student's work",
  };
}

export default async function StudentWorkPage({ params }: Props) {
  await requireUser(ROLE_RULES["/teacher"]);
  const { id, studentId } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  // A draft has no students' work to grade (the API refuses it).
  const assignment = await getTeacherAssignment(id);
  if (!assignment?.published_at) notFound();
  const [work, list, settings] = await Promise.all([
    getStudentWork(id, studentId),
    getAssignmentWork(id),
    getDateSettings(),
  ]);
  if (!work || !list) notFound();
  return (
    <StudentWorkDetailView
      assignment={assignment}
      work={work}
      list={list}
      settings={settings}
    />
  );
}
