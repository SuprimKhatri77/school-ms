import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getDateSettings } from "@/lib/dates/settings";
import { getAcademicYears } from "@/modules/admin/calendar/data";
import { RoundDetailView } from "@/modules/admin/admissions/components/round-detail";
import { getRound } from "@/modules/admin/admissions/data";
import { getPrograms } from "@/modules/admin/programs/data";

type Props = { params: Promise<{ roundId: string }> };

/** The round, or null for an id that isn't one (the API would answer 400). */
async function loadRound(params: Props["params"]) {
  const { roundId } = await params;
  if (!z.uuid().safeParse(roundId).success) return null;
  return getRound(roundId);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const round = await loadRound(params);
  return { title: round?.title ?? "Admissions" };
}

export default async function RoundPage({ params }: Props) {
  await requireUser(ROLE_RULES["/admin"]);
  const round = await loadRound(params);
  if (!round) notFound();
  const [programs, years, settings] = await Promise.all([
    getPrograms(),
    getAcademicYears(),
    getDateSettings(),
  ]);
  return (
    <RoundDetailView
      round={round}
      programs={programs}
      years={years}
      settings={settings}
    />
  );
}
