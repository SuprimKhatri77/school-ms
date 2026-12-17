"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SelectField } from "@/components/form/select-field";

/** Picks the year the list shows; the address holds the choice. */
export function RoundFilters({
  years,
  yearId,
}: {
  years: { id: string; name: string; is_current: boolean }[];
  /** Empty for all years. */
  yearId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div
      className="flex flex-col gap-3 sm:flex-row"
      aria-busy={pending || undefined}
    >
      <SelectField
        id="rounds-year"
        label="Year"
        className="sm:w-56"
        value={yearId}
        onChange={(value) =>
          startTransition(() =>
            router.push(
              value ? `/admin/admissions?year=${value}` : "/admin/admissions",
            ),
          )
        }
        options={[
          { value: "", label: "All years" },
          ...years.map((year) => ({
            value: year.id,
            label: year.is_current ? `${year.name} (current)` : year.name,
          })),
        ]}
        searchPlaceholder="Search years"
      />
    </div>
  );
}
