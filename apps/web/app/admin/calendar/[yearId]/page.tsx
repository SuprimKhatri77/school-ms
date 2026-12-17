import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { YearDetail } from "@/modules/admin/calendar/components/year-detail";
import { getAcademicYear } from "@/modules/admin/calendar/data";

type Props = { params: Promise<{ yearId: string }> };

/** The year, or null for an id that isn't one (the API would answer 400). */
async function loadYear(params: Props["params"]) {
  const { yearId } = await params;
  if (!z.uuid().safeParse(yearId).success) return null;
  return getAcademicYear(yearId);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const year = await loadYear(params);
  return { title: year ? year.name : "Academic calendar" };
}

export default async function YearPage({ params }: Props) {
  await requireUser(ROLE_RULES["/admin"]);
  const year = await loadYear(params);
  if (!year) notFound();
  return <YearDetail year={year} />;
}
