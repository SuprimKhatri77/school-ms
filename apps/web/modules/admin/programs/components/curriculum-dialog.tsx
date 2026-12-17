"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { putApiV1AdminProgramLevelsByIdSubjects } from "@repo/api-client";
import {
  SetCurriculumBodySchema,
  type ProgramLevel,
  type Subject,
} from "@repo/types";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckboxField } from "@/components/form/checkbox-field";
import { FormAlert } from "@/components/form/form-alert";
import { inputClassName } from "@/components/form/input-class";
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
import { cn } from "@/lib/utils";

type Option = {
  id: string;
  code: string;
  name: string;
  credit_hours?: number;
  /** Retired since it was added: kept, but no longer offered elsewhere. */
  retired?: boolean;
};

const credits = (hours: number) => `${hours} credit${hours === 1 ? "" : "s"}`;

/**
 * Picks the subjects a level's sections start with, and which of them are
 * electives. Retired subjects already in the curriculum stay in the list so
 * saving never drops one unseen.
 */
export function CurriculumDialog({
  level,
  subjects,
  trigger,
}: {
  level: ProgramLevel;
  /** The active subjects. */
  subjects: Subject[];
  trigger: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  // subject id -> is elective
  const [selected, setSelected] = useState<Map<string, boolean>>(new Map());
  const [query, setQuery] = useState("");
  const form = useApiForm(
    SetCurriculumBodySchema,
    async (body) => {
      const { data } = await putApiV1AdminProgramLevelsByIdSubjects({
        client: apiClient,
        path: { id: level.id },
        body,
        throwOnError: true,
      });
      return data.message;
    },
    { onDone: () => setOpen(false) },
  );

  const options = useMemo<Option[]>(() => {
    const known = new Set(subjects.map((subject) => subject.id));
    const retired = level.subjects
      .filter((subject) => !known.has(subject.subject_id))
      .map((subject) => ({
        id: subject.subject_id,
        code: subject.code,
        name: subject.name,
        credit_hours: subject.credit_hours,
        retired: true,
      }));
    return [...subjects, ...retired].sort((a, b) =>
      a.code.localeCompare(b.code),
    );
  }, [subjects, level.subjects]);

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? options.filter(
        (option) =>
          option.code.toLowerCase().includes(needle) ||
          option.name.toLowerCase().includes(needle),
      )
    : options;

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Map(current);
      if (checked) next.set(id, current.get(id) ?? false);
      else next.delete(id);
      return next;
    });
    form.reset();
  }

  function setElective(id: string, elective: boolean) {
    setSelected((current) => new Map(current).set(id, elective));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setSelected(
            new Map(level.subjects.map((s) => [s.subject_id, s.is_elective])),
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
        title={`Subjects for ${level.name}`}
        description="Sections of this level start with these subjects as their courses. Changing them later doesn't change existing sections."
        className="max-w-xl"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit({
              subjects: [...selected].map(([subject_id, is_elective]) => ({
                subject_id,
                is_elective,
              })),
            });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError ?? form.fieldErrors.subjects}</FormAlert>

            {options.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                There are no subjects yet. Add them under{" "}
                <Link
                  href="/admin/subjects"
                  className="font-medium text-link underline-offset-2 hover:underline"
                >
                  Subjects
                </Link>{" "}
                first.
              </p>
            ) : (
              <>
                <div className="relative">
                  <MagnifyingGlassIcon
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    type="search"
                    aria-label="Search subjects"
                    placeholder="Search subjects"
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
                {shown.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No subject matches &ldquo;{query.trim()}&rdquo;.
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
                            id={`program-subject-${option.id}`}
                            label={option.name}
                            detail={`${option.code}${option.credit_hours ? ` · ${credits(option.credit_hours)}` : ""}${option.retired ? " · retired" : ""}`}
                            checked={checked}
                            onChange={(value) => toggle(option.id, value)}
                          />
                          {checked ? (
                            <CheckboxField
                              id={`program-elective-${option.id}`}
                              label={
                                <span className="text-[12.5px]">Elective</span>
                              }
                              checked={selected.get(option.id) ?? false}
                              onChange={(value) =>
                                setElective(option.id, value)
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
                Save subjects
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
