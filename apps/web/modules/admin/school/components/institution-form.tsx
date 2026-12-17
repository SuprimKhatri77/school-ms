"use client";

import { putApiV1AdminInstitution } from "@repo/api-client";
import {
  type Calendar,
  type Institution,
  InstitutionBodySchema,
  type InstitutionKind,
} from "@repo/types";
import { useState } from "react";
import { ChoiceField } from "@/components/form/choice-field";
import { FormAlert } from "@/components/form/form-alert";
import {
  type SelectGroup,
  type SelectOption,
  SelectField,
} from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { useApiForm } from "@/lib/forms/use-api-action";

type Values = {
  name: string;
  short_name: string;
  kind: InstitutionKind;
  email: string;
  phone: string;
  address: string;
  website: string;
  timezone: string;
  calendar: Calendar;
  currency: string;
};

/** What a school in Nepal most likely uses, before anything is saved. */
const NEW_SCHOOL: Values = {
  name: "",
  short_name: "",
  kind: "school",
  email: "",
  phone: "",
  address: "",
  website: "",
  timezone: "Asia/Kathmandu",
  calendar: "bs",
  currency: "NPR",
};

function initialValues(institution: Institution | null): Values {
  if (!institution) return NEW_SCHOOL;
  return {
    name: institution.name,
    short_name: institution.short_name ?? "",
    kind: institution.kind,
    email: institution.email ?? "",
    phone: institution.phone ?? "",
    address: institution.address ?? "",
    website: institution.website ?? "",
    timezone: institution.timezone,
    calendar: institution.calendar,
    currency: institution.currency,
  };
}

/** Trimmed, with a blank optional field left out: the API clears it. */
const optional = (value: string) => value.trim() || undefined;

export function InstitutionForm({
  institution,
  timeZones,
  currencies,
  today,
}: {
  institution: Institution | null;
  timeZones: (SelectOption | SelectGroup)[];
  currencies: SelectOption[];
  /** Today in each calendar, to show what the choice looks like. */
  today: Record<Calendar, string>;
}) {
  const [values, setValues] = useState<Values>(() =>
    initialValues(institution),
  );
  const form = useApiForm(InstitutionBodySchema, async (body) => {
    const { data } = await putApiV1AdminInstitution({
      client: apiClient,
      body,
      throwOnError: true,
    });
    return data.message;
  });

  function set<Field extends keyof Values>(field: Field, value: Values[Field]) {
    setValues((current) => ({ ...current, [field]: value }));
    form.clearFieldError(field);
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    form.handleSubmit({
      name: values.name.trim(),
      short_name: optional(values.short_name),
      kind: values.kind,
      email: optional(values.email),
      phone: optional(values.phone),
      address: optional(values.address),
      website: optional(values.website),
      // Not editable here yet (uploads come later); sent back so saving
      // doesn't clear it.
      logo_url: institution?.logo_url,
      timezone: values.timezone,
      calendar: values.calendar,
      currency: values.currency,
    });
  }

  const errors = form.fieldErrors;

  return (
    <form
      onSubmit={save}
      noValidate
      className="border border-border bg-card"
      aria-label="School settings"
    >
      <FormSection
        title="The school"
        detail="How the school is named across the app and on printouts."
      >
        <TextField
          id="name"
          label="Name"
          value={values.name}
          onChange={(value) => set("name", value)}
          error={errors.name}
          autoComplete="organization"
          maxLength={200}
          required
          className="sm:col-span-2"
        />
        <TextField
          id="short_name"
          label="Short name"
          value={values.short_name}
          onChange={(value) => set("short_name", value)}
          error={errors.short_name}
          description="Where space is tight, such as on phones. Optional."
          maxLength={50}
        />
        <ChoiceField
          id="kind"
          legend="Type"
          value={values.kind}
          onChange={(value) => set("kind", value)}
          error={errors.kind}
          choices={[
            { value: "school", label: "School" },
            { value: "college", label: "College" },
            { value: "university", label: "University" },
          ]}
          className="sm:col-span-2"
        />
      </FormSection>

      <FormSection
        title="Contact"
        detail="Shown to parents and students. All optional."
      >
        <TextField
          id="email"
          label="Email"
          type="email"
          value={values.email}
          onChange={(value) => set("email", value)}
          error={errors.email}
          autoComplete="email"
          maxLength={254}
        />
        <TextField
          id="phone"
          label="Phone"
          type="tel"
          value={values.phone}
          onChange={(value) => set("phone", value)}
          error={errors.phone}
          autoComplete="tel"
          maxLength={30}
        />
        <TextField
          id="address"
          label="Address"
          value={values.address}
          onChange={(value) => set("address", value)}
          error={errors.address}
          autoComplete="street-address"
          maxLength={500}
          className="sm:col-span-2"
        />
        <TextField
          id="website"
          label="Website"
          type="url"
          value={values.website}
          onChange={(value) => set("website", value)}
          error={errors.website}
          placeholder="https://"
          autoComplete="url"
          maxLength={500}
          className="sm:col-span-2"
        />
      </FormSection>

      <FormSection
        title="Dates and money"
        detail="How every date in the app is shown and picked, when a day starts, and the currency for fees."
      >
        <ChoiceField
          id="calendar"
          legend="Calendar"
          value={values.calendar}
          onChange={(value) => set("calendar", value)}
          error={errors.calendar}
          choices={[
            {
              value: "bs",
              label: "Bikram Sambat (BS)",
              detail: `Today is ${today.bs}`,
            },
            {
              value: "ad",
              label: "Gregorian (AD)",
              detail: `Today is ${today.ad}`,
            },
          ]}
          className="sm:col-span-2"
        />
        <SelectField
          id="timezone"
          label="Time zone"
          value={values.timezone}
          onChange={(value) => set("timezone", value)}
          options={timeZones}
          error={errors.timezone}
        />
        <SelectField
          id="currency"
          label="Currency"
          value={values.currency}
          onChange={(value) => set("currency", value)}
          options={currencies}
          error={errors.currency}
        />
      </FormSection>

      <div className="flex flex-col gap-3 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="sm:max-w-md">
          <FormAlert>{form.formError}</FormAlert>
        </div>
        <Button type="submit" pending={form.pending} className="sm:ml-auto">
          {institution ? "Save changes" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}

function FormSection({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-x-10 gap-y-5 border-b border-border px-5 py-6 last-of-type:border-b-0 sm:px-6 lg:grid-cols-[16rem_1fr]">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          {detail}
        </p>
      </div>
      <div className="grid content-start gap-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}
