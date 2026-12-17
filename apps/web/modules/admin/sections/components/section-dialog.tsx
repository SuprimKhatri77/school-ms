"use client";

import {
  getApiV1AdminProgramsById,
  postApiV1AdminSections,
  putApiV1AdminSectionsById,
} from "@repo/api-client";
import {
  CreateSectionBodySchema,
  UpdateSectionBodySchema,
  type CreateSectionBody,
  type ProgramLevel,
  type ProgramListItem,
  type Section,
  type UpdateSectionBody,
} from "@repo/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactElement } from "react";
import { FormAlert } from "@/components/form/form-alert";
import { SelectField, type SelectOption } from "@/components/form/select-field";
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
import type { TeacherOption } from "../data";

type Named = { id: string; name: string };

type Props =
  | {
      mode: "create";
      year: Named;
      terms: Named[];
      programs: ProgramListItem[];
      teachers: TeacherOption[];
      trigger: ReactElement;
    }
  | {
      mode: "edit";
      section: Section;
      teachers: TeacherOption[];
      trigger: ReactElement;
    };

type Values = {
  programId: string;
  levelId: string;
  termId: string;
  name: string;
  teacherId: string;
  capacity: string;
};

const EMPTY: Values = {
  programId: "",
  levelId: "",
  termId: "",
  name: "",
  teacherId: "",
  capacity: "",
};

const NONE: SelectOption = { value: "", label: "None" };

/** A class teacher who has since lost the role starts as "None". */
const sectionValues = (
  section: Section,
  teachers: TeacherOption[],
): Values => ({
  ...EMPTY,
  name: section.name,
  teacherId:
    section.class_teacher &&
    teachers.some((teacher) => teacher.id === section.class_teacher?.id)
      ? section.class_teacher.id
      : "",
  capacity: section.capacity === undefined ? "" : String(section.capacity),
});

/** An empty box means no limit; anything else goes to the schema as typed. */
function parseCapacity(value: string): number | undefined {
  const text = value.trim();
  return text === "" ? undefined : Number(text);
}

/**
 * Adds a section, or edits one's name, class teacher and capacity. Its level,
 * year and term are fixed once it exists.
 */
export function SectionDialog(props: Props) {
  const { trigger, teachers } = props;
  const router = useRouter();
  const editing = props.mode === "edit";
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Values>(
    props.mode === "edit" ? sectionValues(props.section, teachers) : EMPTY,
  );
  const [levels, setLevels] = useState<ProgramLevel[]>([]);
  const [levelsLoading, setLevelsLoading] = useState(false);
  const [levelsError, setLevelsError] = useState<string | null>(null);
  // Counts level fetches, so a slow answer for an earlier program is dropped.
  const latestFetch = useRef(0);

  const form = useApiForm(
    editing ? UpdateSectionBodySchema : CreateSectionBodySchema,
    async (body) => {
      if (props.mode === "edit") {
        const { data } = await putApiV1AdminSectionsById({
          client: apiClient,
          path: { id: props.section.id },
          body: body as UpdateSectionBody,
          throwOnError: true,
        });
        return data.message;
      }
      const { data } = await postApiV1AdminSections({
        client: apiClient,
        body: body as CreateSectionBody,
        throwOnError: true,
      });
      // The new section's page is where its courses and students are added.
      const id = data.data?.id;
      if (id) router.push(`/admin/sections/${id}`);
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
        termId: "academic_term_id",
        name: "name",
        teacherId: "class_teacher_id",
        capacity: "capacity",
      }[field],
    );
  }

  async function chooseProgram(programId: string) {
    const fetchId = ++latestFetch.current;
    setValues((current) => ({
      ...current,
      programId,
      levelId: "",
      termId: "",
    }));
    setLevels([]);
    setLevelsError(null);
    setLevelsLoading(true);
    try {
      const { data } = await getApiV1AdminProgramsById({
        client: apiClient,
        path: { id: programId },
        throwOnError: true,
      });
      if (fetchId !== latestFetch.current) return;
      setLevels(
        [...(data.data?.levels ?? [])].sort((a, b) => a.position - b.position),
      );
    } catch {
      if (fetchId !== latestFetch.current) return;
      setLevelsError("Couldn't load the program's levels. Try again.");
    } finally {
      if (fetchId === latestFetch.current) setLevelsLoading(false);
    }
  }

  const teacherOptions: SelectOption[] = [
    NONE,
    ...teachers.map((teacher) => ({ value: teacher.id, label: teacher.name })),
  ];
  // A class teacher who lost the role can't be kept (the API only takes
  // teachers), so say that saving clears them rather than doing it silently.
  const formerTeacher =
    props.mode === "edit" &&
    props.section.class_teacher &&
    !teachers.some((teacher) => teacher.id === props.section.class_teacher?.id)
      ? props.section.class_teacher
      : undefined;

  const program =
    props.mode === "create"
      ? props.programs.find((candidate) => candidate.id === values.programId)
      : undefined;
  const byTerm = program?.advances_by === "term";

  const section = props.mode === "edit" ? props.section : undefined;
  const sectionTerm = section?.academic_term;

  const description =
    props.mode === "create"
      ? `In ${props.year.name}. Its courses start from the level's subjects.`
      : `${props.section.level.name} in ${props.section.academic_year.name}${
          sectionTerm ? `, ${sectionTerm.name}` : ""
        }. The level, year and term can't change.`;

  const teacherField = (
    <SelectField
      id="section-class_teacher_id"
      label="Class teacher"
      value={values.teacherId}
      onChange={(value) => set("teacherId", value)}
      options={teacherOptions}
      error={form.fieldErrors.class_teacher_id}
      description={
        formerTeacher && !values.teacherId
          ? `${formerTeacher.name} no longer has the teacher role; saving removes them.`
          : teachers.length === 0
            ? "No one has the teacher role yet."
            : undefined
      }
      searchPlaceholder="Search teachers"
    />
  );

  const nameField = (
    <TextField
      id="section-name"
      label="Name"
      value={values.name}
      onChange={(value) => set("name", value)}
      error={form.fieldErrors.name}
      description="Such as A, B or Morning."
      maxLength={50}
      required
    />
  );

  const capacityField = (
    <TextField
      id="section-capacity"
      label="Capacity"
      value={values.capacity}
      onChange={(value) => set("capacity", value)}
      error={form.fieldErrors.capacity}
      description="Most students it takes. Optional."
      inputMode="numeric"
    />
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          latestFetch.current++;
          setValues(
            props.mode === "edit"
              ? sectionValues(props.section, teachers)
              : EMPTY,
          );
          setLevels([]);
          setLevelsError(null);
          setLevelsLoading(false);
          form.reset();
        }
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent
        title={props.mode === "create" ? "Add a section" : "Edit section"}
        description={description}
        className="max-w-xl"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (props.mode === "create") {
              form.handleSubmit({
                program_level_id: values.levelId || undefined,
                academic_year_id: props.year.id,
                // A term-based program's section needs one: "" fails the
                // schema as "Term is required" before the API is asked.
                academic_term_id: byTerm ? values.termId : undefined,
                name: values.name.trim(),
                class_teacher_id: values.teacherId || undefined,
                capacity: parseCapacity(values.capacity),
              });
            } else {
              // Leaving these out clears them, which is what "None" means.
              form.handleSubmit({
                name: values.name.trim(),
                class_teacher_id: values.teacherId || undefined,
                capacity: parseCapacity(values.capacity),
              });
            }
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError ?? levelsError}</FormAlert>
            {props.mode === "create" ? (
              <div className="grid gap-5 sm:grid-cols-2">
                <SelectField
                  id="section-program"
                  label="Program"
                  value={values.programId}
                  onChange={(value) => void chooseProgram(value)}
                  // Level can't be picked yet, so the missing choice is here.
                  error={
                    !values.programId && form.fieldErrors.program_level_id
                      ? "Program is required"
                      : undefined
                  }
                  options={props.programs
                    .filter((candidate) => candidate.is_active)
                    .map((candidate) => ({
                      value: candidate.id,
                      label: candidate.name,
                    }))}
                  description={
                    props.programs.some((candidate) => candidate.is_active)
                      ? undefined
                      : "No programs yet. Add them under Programs first."
                  }
                  searchPlaceholder="Search programs"
                />
                <SelectField
                  id="section-level"
                  label="Level"
                  value={values.levelId}
                  onChange={(value) => set("levelId", value)}
                  options={levels.map((level) => ({
                    value: level.id,
                    label: level.name,
                  }))}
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
                        : levels.length === 0 && !levelsError
                          ? "This program has no levels yet."
                          : undefined
                  }
                  disabled={!values.programId || levelsLoading}
                  searchPlaceholder="Search levels"
                />
                {nameField}
                {byTerm ? (
                  props.terms.length === 0 ? (
                    <p className="self-center text-[13px] text-muted-foreground">
                      {props.year.name} has no terms yet. Add them under{" "}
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
                      id="section-term"
                      label="Term"
                      value={values.termId}
                      onChange={(value) => set("termId", value)}
                      options={props.terms.map((term) => ({
                        value: term.id,
                        label: term.name,
                      }))}
                      error={form.fieldErrors.academic_term_id}
                    />
                  )
                ) : null}
                {teacherField}
                {capacityField}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                {nameField}
                {teacherField}
                {capacityField}
              </div>
            )}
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
                disabled={
                  props.mode === "create" && byTerm && props.terms.length === 0
                }
              >
                {props.mode === "create" ? "Add section" : "Save changes"}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
