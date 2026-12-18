"use client";

import type { StaffApplicationStatus } from "@repo/types";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SelectField } from "@/components/form/select-field";
import { SegmentedLinks } from "@/components/ui/segmented-links";
import { APPLICATION_STATUS_LABEL } from "@/modules/apply/rules";
import { applicationsHref } from "../rules";

const STATUSES: StaffApplicationStatus[] = [
  "submitted",
  "shortlisted",
  "waitlisted",
  "accepted",
  "rejected",
  "withdrawn",
];

/** Picks the round and status the queue shows; the address holds the choice. */
export function ApplicationFilters({
  rounds,
  roundId,
  status,
}: {
  rounds: { id: string; title: string }[];
  /** Empty for all rounds. */
  roundId: string;
  /** Empty for all statuses. */
  status: StaffApplicationStatus | "";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div
      className="flex flex-wrap items-end gap-3"
      aria-busy={pending || undefined}
    >
      <SelectField
        id="applications-round"
        label="Round"
        className="sm:w-72"
        value={roundId}
        onChange={(value) =>
          startTransition(() =>
            router.push(applicationsHref(value || undefined, status)),
          )
        }
        options={[
          { value: "", label: "All rounds" },
          ...rounds.map((round) => ({ value: round.id, label: round.title })),
        ]}
        searchPlaceholder="Search rounds"
      />
      <SegmentedLinks
        id="applications-status"
        label="Status"
        items={[
          {
            key: "all",
            label: "All",
            href: applicationsHref(roundId || undefined, ""),
            current: status === "",
          },
          ...STATUSES.map((key) => ({
            key,
            label: APPLICATION_STATUS_LABEL[key].label,
            href: applicationsHref(roundId || undefined, key),
            current: status === key,
          })),
        ]}
      />
    </div>
  );
}
