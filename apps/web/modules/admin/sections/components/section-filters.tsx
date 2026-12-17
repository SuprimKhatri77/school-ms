"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SelectField } from "@/components/form/select-field";

/** Picks the year and program the list shows; the address holds the choice. */
export function SectionFilters({
  years,
  yearId,
  programs,
  programId,
}: {
  years: { id: string; name: string; is_current: boolean }[];
  yearId: string;
  programs: { id: string; name: string }[];
  programId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function go(year: string, program: string) {
    const params = new URLSearchParams({ year });
    if (program) params.set("program", program);
    startTransition(() => router.push(`/admin/sections?${params}`));
  }

  return (
    <div
      className="flex flex-col gap-3 sm:flex-row"
      aria-busy={pending || undefined}
    >
      <SelectField
        id="sections-year"
        label="Year"
        className="sm:w-56"
        value={yearId}
        onChange={(value) => go(value, programId ?? "")}
        options={years.map((year) => ({
          value: year.id,
          label: year.is_current ? `${year.name} (current)` : year.name,
        }))}
        searchPlaceholder="Search years"
      />
      <SelectField
        id="sections-program"
        label="Program"
        className="sm:w-56"
        value={programId ?? ""}
        onChange={(value) => go(yearId, value)}
        options={[
          { value: "", label: "All programs" },
          ...programs.map((program) => ({
            value: program.id,
            label: program.name,
          })),
        ]}
        searchPlaceholder="Search programs"
      />
    </div>
  );
}
