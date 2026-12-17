"use client";

import {
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
  XIcon,
} from "@phosphor-icons/react";
import { putApiV1AdminProgramsByIdLevels } from "@repo/api-client";
import { SetProgramLevelsBodySchema, type ProgramDetail } from "@repo/types";
import { useEffect, useRef, useState } from "react";
import { FormAlert } from "@/components/form/form-alert";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { Hint } from "@/components/ui/hint";
import { apiClient } from "@/lib/api/client";
import { useApiForm } from "@/lib/forms/use-api-action";
import { LEVEL_PRESETS } from "../level-presets";

const MAX_LEVELS = 30;

type Row = { key: string; id?: string; name: string };

const rowsOf = (program: ProgramDetail): Row[] =>
  program.levels.map((level) => ({
    key: crypto.randomUUID(),
    id: level.id,
    name: level.name,
  }));

/**
 * Edits the program's ordered levels in a draft, then saves them all at once.
 * A row with an id is an existing level (kept with its curriculum); one
 * without is new; one removed from the draft is deleted on save.
 */
export function LevelsDialog({
  program,
  trigger,
}: {
  program: ProgramDetail;
  trigger: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const focusKey = useRef<string | null>(null);
  // Problems found here, before asking the API; keyed like "levels.0.name".
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const form = useApiForm(
    SetProgramLevelsBodySchema,
    async (body) => {
      const { data } = await putApiV1AdminProgramsByIdLevels({
        client: apiClient,
        path: { id: program.id },
        body,
        throwOnError: true,
      });
      return data.message;
    },
    { onDone: () => setOpen(false) },
  );

  useEffect(() => {
    // After adding a level, once its input is on the page.
    if (!focusKey.current) return;
    document.getElementById(`program-level-${focusKey.current}`)?.focus();
    focusKey.current = null;
  }, [rows]);

  const errors = { ...form.fieldErrors, ...localErrors };

  function change(next: Row[]) {
    setRows(next);
    // Positions shift, so old messages no longer point at the right row.
    setLocalErrors({});
    form.reset();
  }

  function rename(index: number, name: string) {
    setRows((current) =>
      current.map((row, i) => (i === index ? { ...row, name } : row)),
    );
    setLocalErrors({});
    form.clearFieldError(`levels.${index}.name`);
    form.clearFieldError("levels");
  }

  function move(index: number, by: -1 | 1) {
    const next = [...rows];
    const target = index + by;
    [next[index], next[target]] = [next[target]!, next[index]!];
    change(next);
  }

  function add() {
    const row: Row = { key: crypto.randomUUID(), name: "" };
    change([...rows, row]);
    focusKey.current = row.key;
  }

  function submit() {
    const body = {
      levels: rows.map((row) => ({
        ...(row.id ? { id: row.id } : {}),
        name: row.name.trim(),
      })),
    };
    const parsed = SetProgramLevelsBodySchema.safeParse(body);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const path = issue.path.join(".");
        // The schema's own wording for an empty list reads like a data rule.
        const message =
          path === "levels" && issue.code === "too_small"
            ? "Add at least one level."
            : issue.message;
        if (!next[path]) next[path] = message;
      }
      setLocalErrors(next);
      return;
    }
    setLocalErrors({});
    form.handleSubmit(parsed.data);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setRows(rowsOf(program));
          setLocalErrors({});
          form.reset();
        }
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger render={trigger} />
      <DialogContent
        title={`Levels of ${program.name}`}
        description="In the order students move up, the first at the top."
        className="max-w-lg"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError ?? errors.levels}</FormAlert>

            {rows.length === 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  No levels yet. Start from a common set, or add them one by
                  one.
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {LEVEL_PRESETS.map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="-ml-2.5 text-link"
                      onClick={() =>
                        change(
                          preset.names.map((name) => ({
                            key: crypto.randomUUID(),
                            name,
                          })),
                        )
                      }
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
              </div>
            ) : (
              <ul className="flex max-h-[50vh] flex-col gap-3 overflow-y-auto pr-1">
                {rows.map((row, index) => {
                  const name = row.name.trim() || `level ${index + 1}`;
                  return (
                    <li key={row.key} className="flex items-start gap-1">
                      <TextField
                        id={`program-level-${row.key}`}
                        label={`Level ${index + 1}`}
                        value={row.name}
                        onChange={(value) => rename(index, value)}
                        error={errors[`levels.${index}.name`]}
                        maxLength={60}
                        className="min-w-0 flex-1"
                      />
                      <span className="flex shrink-0 pt-4">
                        <Hint label="Move up">
                          <Button
                            type="button"
                            variant="ghost"
                            size="action"
                            aria-label={`Move ${name} up`}
                            disabled={index === 0}
                            onClick={() => move(index, -1)}
                          >
                            <ArrowUpIcon aria-hidden />
                          </Button>
                        </Hint>
                        <Hint label="Move down">
                          <Button
                            type="button"
                            variant="ghost"
                            size="action"
                            aria-label={`Move ${name} down`}
                            disabled={index === rows.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            <ArrowDownIcon aria-hidden />
                          </Button>
                        </Hint>
                        <Hint label="Remove">
                          <Button
                            type="button"
                            variant="ghost"
                            size="action"
                            className="text-bad hover:bg-bad-bg hover:text-bad"
                            aria-label={`Remove ${name}`}
                            onClick={() =>
                              change(rows.filter((_, i) => i !== index))
                            }
                          >
                            <XIcon aria-hidden />
                          </Button>
                        </Hint>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            {rows.length < MAX_LEVELS ? (
              <div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-ml-2.5"
                  onClick={add}
                >
                  <PlusIcon aria-hidden weight="bold" />
                  Add a level
                </Button>
              </div>
            ) : null}

            <p className="text-[12.5px] text-muted-foreground">
              Removing a level also removes its curriculum. A level that has
              sections can&apos;t be removed.
            </p>

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <DialogClose
                render={<Button variant="outline" disabled={form.pending} />}
              >
                Cancel
              </DialogClose>
              <Button type="submit" pending={form.pending}>
                Save levels
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
