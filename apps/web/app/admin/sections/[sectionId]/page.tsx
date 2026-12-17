import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getDateSettings } from "@/lib/dates/settings";
import { SectionDetailView } from "@/modules/admin/sections/components/section-detail";
import {
  getAllTeachers,
  getSection,
  getSectionEnrollments,
} from "@/modules/admin/sections/data";
import { getAllActiveSubjects } from "@/modules/admin/subjects/data";

type Props = { params: Promise<{ sectionId: string }> };

/** The section, or null for an id that isn't one (the API would answer 400). */
async function loadSection(params: Props["params"]) {
  const { sectionId } = await params;
  if (!z.uuid().safeParse(sectionId).success) return null;
  return getSection(sectionId);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const section = await loadSection(params);
  return {
    title: section ? `${section.level.name} ${section.name}` : "Sections",
  };
}

export default async function SectionPage({ params }: Props) {
  await requireUser(ROLE_RULES["/admin"]);
  const { sectionId } = await params;
  const section = await loadSection(params);
  if (!section) notFound();
  const [enrollments, teachers, subjects, settings] = await Promise.all([
    getSectionEnrollments(sectionId),
    getAllTeachers(),
    getAllActiveSubjects(),
    getDateSettings(),
  ]);
  return (
    <SectionDetailView
      section={section}
      enrollments={enrollments}
      teachers={teachers}
      subjects={subjects}
      calendar={settings.calendar}
    />
  );
}
