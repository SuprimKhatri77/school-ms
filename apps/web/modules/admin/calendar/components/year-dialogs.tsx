"use client";

import { PencilSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import {
  postApiV1AdminAcademicYears,
  postApiV1AdminAcademicYearsByIdTerms,
  putApiV1AdminAcademicTermsById,
  putApiV1AdminAcademicYearsById,
} from "@repo/api-client";
import type { AcademicTerm, AcademicYear } from "@repo/types";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { PeriodDialog } from "./period-dialog";

/** "Add year": a new year starts without terms and isn't current. */
export function AddYearButton({
  variant = "default",
}: {
  variant?: "default" | "outline";
}) {
  return (
    <PeriodDialog
      kind="year"
      title="Add an academic year"
      description="Its first and last day. Add its terms next, then make it current when it starts."
      submitLabel="Add year"
      trigger={
        <Button variant={variant}>
          <PlusIcon weight="bold" />
          Add year
        </Button>
      }
      onSubmit={async (body) => {
        const { data } = await postApiV1AdminAcademicYears({
          client: apiClient,
          body,
          throwOnError: true,
        });
        return data.message;
      }}
    />
  );
}

export function EditYearButton({ year }: { year: AcademicYear }) {
  return (
    <PeriodDialog
      kind="year"
      period={year}
      title={`Edit ${year.name}`}
      description="Its terms have to stay within the new dates."
      submitLabel="Save changes"
      trigger={
        <Button variant="ghost" size="action" aria-label={`Edit ${year.name}`}>
          <PencilSimpleIcon aria-hidden />
        </Button>
      }
      onSubmit={async (body) => {
        const { data } = await putApiV1AdminAcademicYearsById({
          client: apiClient,
          path: { id: year.id },
          body,
          throwOnError: true,
        });
        return data.message;
      }}
    />
  );
}

export function AddTermButton({
  year,
  variant = "outline",
}: {
  year: AcademicYear;
  variant?: "default" | "outline";
}) {
  return (
    <PeriodDialog
      kind="term"
      title={`Add a term to ${year.name}`}
      description="Within the year's dates, and not overlapping its other terms."
      submitLabel="Add term"
      min={year.starts_on}
      max={year.ends_on}
      trigger={
        <Button variant={variant}>
          <PlusIcon weight="bold" />
          Add term
        </Button>
      }
      onSubmit={async (body) => {
        const { data } = await postApiV1AdminAcademicYearsByIdTerms({
          client: apiClient,
          path: { id: year.id },
          body,
          throwOnError: true,
        });
        return data.message;
      }}
    />
  );
}

export function EditTermButton({
  year,
  term,
}: {
  year: AcademicYear;
  term: AcademicTerm;
}) {
  return (
    <PeriodDialog
      kind="term"
      period={term}
      title={`Edit ${term.name}`}
      submitLabel="Save changes"
      min={year.starts_on}
      max={year.ends_on}
      trigger={
        <Button variant="ghost" size="action" aria-label={`Edit ${term.name}`}>
          <PencilSimpleIcon aria-hidden />
        </Button>
      }
      onSubmit={async (body) => {
        const { data } = await putApiV1AdminAcademicTermsById({
          client: apiClient,
          path: { id: term.id },
          body,
          throwOnError: true,
        });
        return data.message;
      }}
    />
  );
}
