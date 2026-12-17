"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { TrashIcon } from "@phosphor-icons/react";
import {
  deleteApiV1AdminCoursesById,
  postApiV1AdminSectionsByIdCourses,
  putApiV1AdminCoursesByIdTeachers,
} from "@repo/api-client";
import {
  AddCourseBodySchema,
  SetCourseTeachersBodySchema,
  type SectionCourse,
  type Subject,
} from "@repo/types";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckboxField } from "@/components/form/checkbox-field";
import { FormAlert } from "@/components/form/form-alert";
import { inputClassName } from "@/components/form/input-class";
import { SelectField } from "@/components/form/select-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { HoldButton } from "@/components/ui/hold-button";
import { apiClient } from "@/lib/api/client";
import { useApiAction, useApiForm } from "@/lib/forms/use-api-action";
import { cn } from "@/lib/utils";
import type { TeacherOption } from "../data";

const MAX_TEACHERS = 10;

/**
 * Adds a subject to the section as a course. A subject can be a course of a
 * section once, so the ones already taken aren't offered.
 */
export function AddCourseButton({
  sectionId,
  subjects,
  taken,
}: {
  sectionId: string;
  /** The active subjects. */
  subjects: Subject[];
  /** Ids of the subjects that are already courses here. */
  taken: string[];
}) {
  const [open, setOpen] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const form = useApiForm(
    AddCourseBodySchema,
    async (body) => {
      const { data } = await postApiV1AdminSectionsByIdCourses({
        client: apiClient,
        path: { id: sectionId },
        body,
        throwOnError: true,
      });
      return data.message;
    },
    { onDone: () => setOpen(false) },
  );

  const options = useMemo(() => {
    const used = new Set(taken);
    return subjects
      .filter((subject) => !used.has(subject.id))
      .map((subject) => ({
        value: subject.id,
        label: `${subject.name} (${subject.code})`,
      }));
  }, [subjects, taken]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setSubjectId("");
          form.reset();
        }
        // Closing mid-save would hide the outcome.
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            Add course
          </Button>
        }
      />
      <DialogContent
        title="Add a course"
        description="A subject taught to this section. Each subject can be added once."
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit({ subject_id: subjectId });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError}</FormAlert>
            {options.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Every active subject is already a course here. Add more under{" "}
                <Link
                  href="/admin/subjects"
                  className="font-medium text-link underline-offset-2 hover:underline"
                >
                  Subjects
                </Link>
                .
              </p>
            ) : (
              <SelectField
                id="course-subject"
                label="Subject"
                value={subjectId}
                onChange={(value) => {
                  setSubjectId(value);
                  form.clearFieldError("subject_id");
                }}
                options={options}
                error={
                  form.fieldErrors.subject_id ? "Choose a subject." : undefined
                }
                searchPlaceholder="Search subjects"
              />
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
                disabled={options.length === 0}
              >
                Add course
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type TeacherChoice = TeacherOption & {
  /**
   * On the course but no longer a teacher. Listed so their removal is seen,
   * not silent; the API refuses them, so they can't stay ticked.
   */
  former?: boolean;
};

/**
 * Sets a course's teachers and which of them lead. Saving replaces the whole
 * list; someone on the course who lost the teacher role is listed unticked,
 * since the API only takes teachers.
 */
export function CourseTeachersDialog({
  course,
  teachers,
  trigger,
}: {
  course: SectionCourse;
  /** Everyone with the teacher role. */
  teachers: TeacherOption[];
  trigger: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  // teacher id -> is lead
  const [selected, setSelected] = useState<Map<string, boolean>>(new Map());
  const [query, setQuery] = useState("");
  const form = useApiForm(
    SetCourseTeachersBodySchema,
    async (body) => {
      const { data } = await putApiV1AdminCoursesByIdTeachers({
        client: apiClient,
        path: { id: course.id },
        body,
        throwOnError: true,
      });
      return data.message;
    },
    { onDone: () => setOpen(false) },
  );

  const options = useMemo<TeacherChoice[]>(() => {
    const known = new Set(teachers.map((teacher) => teacher.id));
    const former = course.teachers
      .filter((teacher) => !known.has(teacher.id))
      .map((teacher) => ({
        id: teacher.id,
        name: teacher.name,
        email: "",
        former: true,
      }));
    return [...teachers, ...former].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [teachers, course.teachers]);

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? options.filter(
        (option) =>
          option.name.toLowerCase().includes(needle) ||
          option.email.toLowerCase().includes(needle),
      )
    : options;
  const atLimit = selected.size >= MAX_TEACHERS;

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Map(current);
      // The first teacher picked is the one in charge until told otherwise.
      if (checked) next.set(id, current.size === 0);
      else next.delete(id);
      return next;
    });
    form.reset();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          const known = new Set(teachers.map((t) => t.id));
          setSelected(
            new Map(
              course.teachers
                .filter((t) => known.has(t.id))
                .map((t) => [t.id, t.is_lead]),
            ),
          );
          setQuery("");
          form.reset();
        }
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent
        title={`Teachers for ${course.subject.name}`}
        description="Mark the lead, the teacher in charge of the course. Saving replaces the list."
        className="max-w-xl"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit({
              teachers: [...selected].map(([teacher_id, is_lead]) => ({
                teacher_id,
                is_lead,
              })),
            });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError ?? form.fieldErrors.teachers}</FormAlert>

            {options.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No one has the teacher role yet.
              </p>
            ) : (
              <>
                {options.length > 8 ? (
                  <div className="relative">
                    <MagnifyingGlassIcon
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <input
                      type="search"
                      aria-label="Search teachers"
                      placeholder="Search teachers"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      // Enter would submit the dialog's form and save.
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.preventDefault();
                      }}
                      maxLength={100}
                      className={cn(
                        inputClassName,
                        "pl-6 [&::-webkit-search-cancel-button]:hidden",
                      )}
                    />
                  </div>
                ) : null}
                {shown.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No teacher matches &ldquo;{query.trim()}&rdquo;.
                  </p>
                ) : (
                  <ul className="flex max-h-80 flex-col gap-3 overflow-y-auto pr-1">
                    {shown.map((option) => {
                      const checked = selected.has(option.id);
                      return (
                        <li
                          key={option.id}
                          className="flex items-start justify-between gap-3"
                        >
                          <CheckboxField
                            id={`course-teacher-${option.id}`}
                            label={option.name}
                            detail={
                              option.former
                                ? "No longer a teacher; saving removes them"
                                : option.email
                            }
                            checked={checked}
                            disabled={option.former || (!checked && atLimit)}
                            onChange={(value) => toggle(option.id, value)}
                          />
                          {checked ? (
                            <CheckboxField
                              id={`course-lead-${option.id}`}
                              label={
                                <span className="text-[12.5px]">Lead</span>
                              }
                              checked={selected.get(option.id) ?? false}
                              onChange={(value) =>
                                setSelected((current) =>
                                  new Map(current).set(option.id, value),
                                )
                              }
                              className="shrink-0"
                            />
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p
                  className="text-[12.5px] text-muted-foreground tabular"
                  aria-live="polite"
                >
                  {selected.size} selected
                  {atLimit ? ` · Up to ${MAX_TEACHERS} teachers.` : ""}
                </p>
              </>
            )}

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <DialogClose
                render={<Button variant="outline" disabled={form.pending} />}
              >
                Cancel
              </DialogClose>
              <Button type="submit" pending={form.pending}>
                Save teachers
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Removes the course; its teacher assignments go with it. */
export function RemoveCourseButton({ course }: { course: SectionCourse }) {
  const action = useApiAction();
  const name = course.subject.name;
  return (
    <HoldButton
      size="action"
      variant="ghost"
      className="text-bad hover:bg-bad-bg hover:text-bad"
      confirmText={`Press again to remove ${name}`}
      armedLabel={<span className="text-[12.5px]">Remove?</span>}
      pending={action.pending}
      pendingText={`Removing ${name}…`}
      onConfirm={() =>
        action.run(async () => {
          const { data } = await deleteApiV1AdminCoursesById({
            client: apiClient,
            path: { id: course.id },
            throwOnError: true,
          });
          return data.message;
        })
      }
    >
      <TrashIcon aria-hidden />
      <span className="sr-only">Remove {name} from this section</span>
    </HoldButton>
  );
}
