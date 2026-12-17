import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { getDateSettings } from "@/lib/dates/settings";
import { ApplicationDetailView } from "@/modules/apply/components/application-detail";
import { getMyApplication } from "@/modules/apply/data";

type Props = { params: Promise<{ id: string }> };

/** The application, or null for an id that isn't one (the API would answer 400). */
async function loadApplication(params: Props["params"]) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return null;
  return getMyApplication(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const application = await loadApplication(params);
  return { title: application?.round.title ?? "Application" };
}

export default async function ApplicationPage({ params }: Props) {
  await requireUser(ROLE_RULES["/apply"]);
  const application = await loadApplication(params);
  if (!application) notFound();
  const settings = await getDateSettings();
  return (
    <ApplicationDetailView application={application} settings={settings} />
  );
}
