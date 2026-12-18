import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getDateSettings } from "@/lib/dates/settings";
import { CourseDetailView } from "@/modules/teacher/components/course-detail";
import {
  getCourseAssignments,
  getCourseOverview,
  getCourseStudents,
} from "@/modules/teacher/data";

type Props = { params: Promise<{ id: string }> };

/** The course, or null for an id that isn't one (the API would answer 400). */
async function loadCourse(params: Props["params"]) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return null;
  return getCourseOverview(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await loadCourse(params);
  return { title: course?.subject.name ?? "My courses" };
}

export default async function CoursePage({ params }: Props) {
  await requireUser(ROLE_RULES["/teacher"]);
  const course = await loadCourse(params);
  if (!course) notFound();
  const [assignments, students, settings] = await Promise.all([
    getCourseAssignments(course.id),
    getCourseStudents(course.id),
    getDateSettings(),
  ]);
  if (!assignments || !students) notFound();
  return (
    <CourseDetailView
      course={course}
      assignments={assignments}
      students={students}
      settings={settings}
    />
  );
}
