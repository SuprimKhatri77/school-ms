import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { ProgramDetailView } from "@/modules/admin/programs/components/program-detail";
import { getProgram } from "@/modules/admin/programs/data";
import { getAllActiveSubjects } from "@/modules/admin/subjects/data";

type Props = { params: Promise<{ programId: string }> };

/** The program, or null for an id that isn't one (the API would answer 400). */
async function loadProgram(params: Props["params"]) {
  const { programId } = await params;
  if (!z.uuid().safeParse(programId).success) return null;
  return getProgram(programId);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const program = await loadProgram(params);
  return { title: program ? program.name : "Programs" };
}

export default async function ProgramPage({ params }: Props) {
  await requireUser(ROLE_RULES["/admin"]);
  const [program, subjects] = await Promise.all([
    loadProgram(params),
    getAllActiveSubjects(),
  ]);
  if (!program) notFound();
  return <ProgramDetailView program={program} subjects={subjects} />;
}
