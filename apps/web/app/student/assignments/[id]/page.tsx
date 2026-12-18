import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getDateSettings } from "@/lib/dates/settings";
import { StudentAssignmentView } from "@/modules/student/components/assignment-view";
import { getStudentAssignment } from "@/modules/student/data";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const assignment = await getStudentAssignment(id);
  return { title: assignment?.title ?? "Assignment" };
}

export default async function StudentAssignmentPage({ params }: Props) {
  await requireUser(ROLE_RULES["/student"]);
  const { id } = await params;
  const [assignment, settings] = await Promise.all([
    getStudentAssignment(id),
    getDateSettings(),
  ]);
  if (!assignment) notFound();
  return <StudentAssignmentView assignment={assignment} settings={settings} />;
}
