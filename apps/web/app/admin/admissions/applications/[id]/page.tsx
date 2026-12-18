import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getDateSettings } from "@/lib/dates/settings";
import { ApplicationReviewView } from "@/modules/admin/admissions/components/application-review";
import {
  getRoundSections,
  getStaffApplication,
} from "@/modules/admin/admissions/data";

type Props = { params: Promise<{ id: string }> };

/** The application, or null for an id that isn't one (the API would answer 400). */
async function loadApplication(params: Props["params"]) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return null;
  return getStaffApplication(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await loadApplication(params);
  return { title: detail?.student_name ?? "Application" };
}

export default async function ApplicationReviewPage({ params }: Props) {
  await requireUser(ROLE_RULES["/admin"]);
  const detail = await loadApplication(params);
  if (!detail) notFound();
  const { round } = detail;
  // Sections only matter while accepting is still open.
  const [sections, settings] = await Promise.all([
    detail.decisions.includes("accepted")
      ? getRoundSections(round.level.id, round.year.id, round.term?.id ?? null)
      : Promise.resolve([]),
    getDateSettings(),
  ]);
  return (
    <ApplicationReviewView
      detail={detail}
      sections={sections}
      settings={settings}
    />
  );
}
