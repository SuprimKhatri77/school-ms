"use client";

import {
  getApiV1AdminAcademicYearsById,
  getApiV1AdminProgramsById,
  postApiV1AdminAdmissionRounds,
  putApiV1AdminAdmissionRoundsById,
} from "@repo/api-client";
import {
  AdmissionRoundBodySchema,
  type AcademicTerm,
  type AcademicYearListItem,
  type AdmissionRoundBody,
  type AdmissionRoundDetail,
  type ProgramLevel,
  type ProgramListItem,
} from "@repo/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactElement } from "react";
import { DateField } from "@/components/form/date-field";
import { FormAlert } from "@/components/form/form-alert";
import { SelectField } from "@/components/form/select-field";
import { TextAreaField } from "@/components/form/text-area-field";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { apiClient } from "@/lib/api/client";
import { useApiForm } from "@/lib/forms/use-api-action";

type Props =
  | {
      mode: "create";
      programs: ProgramListItem[];
      years: AcademicYearListItem[];
      trigger: ReactElement;
    }
  | {
      mode: "edit";
      round: AdmissionRoundDetail;
      programs: ProgramListItem[];
      years: AcademicYearListItem[];
      trigger: ReactElement;
    };

type Values = {
  programId: string;
  levelId: string;
  yearId: string;
  termId: string;
  title: string;
  description: string;
  opensOn: string;
  closesOn: string;
  seats: string;
};

const EMPTY: Values = {
  programId: "",
  levelId: "",
  yearId: "",
  termId: "",
  title: "",
  description: "",
  opensOn: "",
  closesOn: "",
  seats: "",
};

const roundValues = (round: AdmissionRoundDetail): Values => ({
  programId: round.program.id,
  levelId: round.level.id,
  yearId: round.year.id,
  termId: round.term?.id ?? "",
  title: round.title,
  description: round.description ?? "",
  opensOn: round.opens_on,
  closesOn: round.closes_on,
  seats: round.seats === null ? "" : String(round.seats),
});

/** An empty box means no limit; anything else goes to the schema as typed. */
function parseSeats(value: string): number | undefined {
  const text = value.trim();
  return text === "" ? undefined : Number(text);
}

/**
 * Adds a round or edits one. Once people have applied, where it admits to
 * (level, year, term) is fixed; the API refuses a change, so the fields are
 * locked here too.
 */
export function RoundDialog(props: Props) {
  const { trigger, programs, years } = props;
  const router = useRouter();
  const round = props.mode === "edit" ? props.round : undefined;
  const locked = round?.has_applications ?? false;
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Values>(
    round ? roundValues(round) : EMPTY,
  );
  const [levels, setLevels] = useState<ProgramLevel[]>([]);
  const [levelsLoading, setLevelsLoading] = useState(false);
  const [levelsError, setLevelsError] = useState<string | null>(null);
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [termsLoading, setTermsLoading] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  // Count fetches, so a slow answer for an earlier choice is dropped.
  const latestLevels = useRef(0);
  const latestTerms = useRef(0);

  const form = useApiForm(
    AdmissionRoundBodySchema,
    async (body) => {
      if (round) {
        const { data } = await putApiV1AdminAdmissionRoundsById({
          client: apiClient,
          path: { id: round.id },
          body: body as AdmissionRoundBody,
          throwOnError: true,
        });
        return data.message;
      }
      const { data } = await postApiV1AdminAdmissionRounds({
        client: apiClient,
        body: body as AdmissionRoundBody,
        throwOnError: true,
      });
      // The new round's page is where its form is written and it's published.
      const id = data.data?.id;
      if (id) router.push(`/admin/admissions/${id}`);
      return data.message;
    },
    { onDone: () => setOpen(false) },
  );

  function set<Field extends keyof Values>(field: Field, value: Values[Field]) {
    setValues((current) => ({ ...current, [field]: value }));
    form.clearFieldError(
      {
        programId: "program_level_id",
        levelId: "program_level_id",
        yearId: "academic_year_id",
        termId: "academic_term_id",
        title: "title",
        description: "description",
        opensOn: "opens_on",
        closesOn: "closes_on",
        seats: "seats",
      }[field],
    );
  }

  async function loadLevels(programId: string) {
    const fetchId = ++latestLevels.current;
    setLevels([]);
    setLevelsError(null);
    setLevelsLoading(true);
    try {
      const { data } = await getApiV1AdminProgramsById({
        client: apiClient,
        path: { id: programId },
        throwOnError: true,
      });
      if (fetchId !== latestLevels.current) return;
      setLevels(
        [...(data.data?.levels ?? [])].sort((a, b) => a.position - b.position),
      );
    } catch {
      if (fetchId !== latestLevels.current) return;
      setLevelsError("Couldn't load the program's levels. Try again.");
    } finally {
      if (fetchId === latestLevels.current) setLevelsLoading(false);
    }
  }

  async function loadTerms(yearId: string) {
    const fetchId = ++latestTerms.current;
    setTerms([]);
    setTermsError(null);
    setTermsLoading(true);
    try {
      const { data } = await getApiV1AdminAcademicYearsById({
        client: apiClient,
        path: { id: yearId },
        throwOnError: true,
      });
      if (fetchId !== latestTerms.current) return;
      setTerms(data.data?.terms ?? []);
    } catch {
      if (fetchId !== latestTerms.current) return;
      setTermsError("Couldn't load the year's terms. Try again.");
    } finally {
      if (fetchId === latestTerms.current) setTermsLoading(false);
    }
  }

  function chooseProgram(programId: string) {
    setValues((current) => ({ ...current, programId, levelId: "" }));
    void loadLevels(programId);
  }

  function chooseYear(yearId: string) {
    setValues((current) => ({ ...current, yearId, termId: "" }));
    form.clearFieldError("academic_year_id");
    void loadTerms(yearId);
  }

  const program = programs.find(
    (candidate) => candidate.id === values.programId,
  );
  const byTerm = program
    ? program.advances_by === "term"
    : // Locked: the program isn't offered, so go by the round itself.
      round?.term != null;

  // Locked, the pickers only show what the round already has.
  const programOptions = locked
    ? [{ value: round!.program.id, label: round!.program.name }]
    : programs
        .filter(
          (candidate) =>
            candidate.is_active || candidate.id === round?.program.id,
        )
        .map((candidate) => ({ value: candidate.id, label: candidate.name }));
  const levelOptions = locked
    ? [{ value: round!.level.id, label: round!.level.name }]
    : levels.map((level) => ({ value: level.id, label: level.name }));
  const yearOptions = locked
    ? [{ value: round!.year.id, label: round!.year.name }]
    : years.map((year) => ({
        value: year.id,
        label: year.is_current ? `${year.name} (current)` : year.name,
      }));
  const termOptions =
    locked && round?.term
      ? [{ value: round.term.id, label: round.term.name }]
      : terms.map((term) => ({ value: term.id, label: term.name }));

  const lockedHint = locked
    ? "People have applied, so where this round admits to can't change."
    : undefined;

  const yearHasNoTerms =
    byTerm &&
    values.yearId &&
    !termsLoading &&
    !termsError &&
    terms.length === 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          latestLevels.current++;
          latestTerms.current++;
          const start = round ? roundValues(round) : EMPTY;
          setValues(start);
          setLevels([]);
          setLevelsError(null);
          setLevelsLoading(false);
          setTerms([]);
          setTermsError(null);
          setTermsLoading(false);
          form.reset();
          // Editing starts with the round's own level and term to choose from.
          if (round && !locked) {
            void loadLevels(start.programId);
            void loadTerms(start.yearId);
          }
        }
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent
        title={round ? "Edit round" : "New round"}
        description="Where people apply to: one level of a program, between two dates."
        className="max-w-xl"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit({
              program_level_id: values.levelId || undefined,
              academic_year_id: values.yearId || undefined,
              // A term-based program's round needs one: "" fails the schema
              // as "Term is required" before the API is asked.
              academic_term_id: byTerm ? values.termId : undefined,
              title: values.title.trim(),
              // Leaving these out clears them, which is what blank means.
              description: values.description.trim() || undefined,
              opens_on: values.opensOn,
              closes_on: values.closesOn,
              seats: parseSeats(values.seats),
            });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError ?? levelsError ?? termsError}</FormAlert>
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField
                id="round-program"
                label="Program"
                value={values.programId}
                onChange={chooseProgram}
                // Level can't be picked yet, so the missing choice is here.
                error={
                  !values.programId && form.fieldErrors.program_level_id
                    ? "Program is required"
                    : undefined
                }
                options={programOptions}
                description={
                  programOptions.length === 0
                    ? "No programs yet. Add them under Programs first."
                    : undefined
                }
                disabled={locked}
                searchPlaceholder="Search programs"
              />
              <SelectField
                id="round-level"
                label="Level"
                value={values.levelId}
                onChange={(value) => set("levelId", value)}
                options={levelOptions}
                error={
                  values.programId
                    ? form.fieldErrors.program_level_id
                    : undefined
                }
                description={
                  !values.programId
                    ? "Choose a program first"
                    : levelsLoading
                      ? "Loading levels…"
                      : levels.length === 0 && !levelsError && !locked
                        ? "This program has no levels yet."
                        : undefined
                }
                disabled={locked || !values.programId || levelsLoading}
                searchPlaceholder="Search levels"
              />
              <SelectField
                id="round-year"
                label="Academic year"
                value={values.yearId}
                onChange={chooseYear}
                options={yearOptions}
                error={form.fieldErrors.academic_year_id}
                description={
                  years.length === 0
                    ? "No academic years yet. Add one under Academic calendar first."
                    : undefined
                }
                disabled={locked}
                searchPlaceholder="Search years"
              />
              {byTerm ? (
                yearHasNoTerms ? (
                  <p className="self-center text-[13px] text-muted-foreground">
                    This year has no terms yet. Add them under{" "}
                    <Link
                      href="/admin/calendar"
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      Academic calendar
                    </Link>
                    .
                  </p>
                ) : (
                  <SelectField
                    id="round-term"
                    label="Term"
                    value={values.termId}
                    onChange={(value) => set("termId", value)}
                    options={termOptions}
                    error={form.fieldErrors.academic_term_id}
                    description={
                      !values.yearId
                        ? "Choose a year first"
                        : termsLoading
                          ? "Loading terms…"
                          : undefined
                    }
                    disabled={locked || !values.yearId || termsLoading}
                    searchPlaceholder="Search terms"
                  />
                )
              ) : null}
            </div>
            {lockedHint ? (
              <p className="text-[13px] text-muted-foreground">{lockedHint}</p>
            ) : null}
            <TextField
              id="round-title"
              label="Title"
              value={values.title}
              onChange={(value) => set("title", value)}
              error={form.fieldErrors.title}
              description="Such as Grade 1 admissions 2083."
              maxLength={120}
              required
            />
            <TextAreaField
              id="round-description"
              label="Description"
              value={values.description}
              onChange={(value) => set("description", value)}
              error={form.fieldErrors.description}
              description="Shown to visitors on the admissions page. Optional."
              maxLength={4000}
            />
            <div className="grid gap-5 sm:grid-cols-3">
              <DateField
                id="round-opens-on"
                label="Opens on"
                value={values.opensOn}
                onChange={(value) => set("opensOn", value)}
                error={form.fieldErrors.opens_on}
                required
              />
              <DateField
                id="round-closes-on"
                label="Closes on"
                value={values.closesOn}
                onChange={(value) => set("closesOn", value)}
                error={form.fieldErrors.closes_on}
                min={values.opensOn || undefined}
                description="Applications are taken until the end of this day."
                required
              />
              <TextField
                id="round-seats"
                label="Seats"
                value={values.seats}
                onChange={(value) => set("seats", value)}
                error={form.fieldErrors.seats}
                description="Leave blank for no limit."
                inputMode="numeric"
              />
            </div>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <DialogClose
                render={<Button variant="outline" disabled={form.pending} />}
              >
                Cancel
              </DialogClose>
              <Button
                type="submit"
                pending={form.pending}
                // Nothing to pick a term from; the line above says where to add one.
                disabled={Boolean(yearHasNoTerms)}
              >
                {round ? "Save changes" : "Add round"}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
