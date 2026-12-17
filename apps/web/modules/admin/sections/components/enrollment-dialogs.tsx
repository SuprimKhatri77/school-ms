"use client";

import { MagnifyingGlassIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import {
  getApiV1AdminUsers,
  postApiV1AdminSectionsByIdEnrollments,
  putApiV1AdminEnrollmentsById,
} from "@repo/api-client";
import {
  EnrollBodySchema,
  UpdateEnrollmentBodySchema,
  type AdminUser,
  type Enrollment,
  type EnrollmentStatus,
} from "@repo/types";
import { useEffect, useState } from "react";
import { ChoiceField } from "@/components/form/choice-field";
import { DateField } from "@/components/form/date-field";
import { FormAlert } from "@/components/form/form-alert";
import { inputClassName } from "@/components/form/input-class";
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
import { cn } from "@/lib/utils";

type Student = { id: string; name: string; email: string };

/** What a search came back with; `query` says which text it answers. */
type Found = { query: string; students: Student[]; failed: boolean };

const MIN_QUERY = 2;
const RESULTS = 10;

/**
 * Puts a student in the section. The picker searches the API as you type
 * (there can be thousands of students), so only a few are ever loaded.
 */
export function EnrollStudentButton({
  sectionId,
  enrolledIds,
}: {
  sectionId: string;
  /** Students with an enrollment in this section, active or ended. */
  enrolledIds: string[];
}) {
  const [open, setOpen] = useState(false);
  const [student, setStudent] = useState<Student | null>(null);
  const [missing, setMissing] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [rollNumber, setRollNumber] = useState("");
  const [enrolledOn, setEnrolledOn] = useState("");
  const form = useApiForm(
    EnrollBodySchema,
    async (body) => {
      const { data } = await postApiV1AdminSectionsByIdEnrollments({
        client: apiClient,
        path: { id: sectionId },
        body,
        throwOnError: true,
      });
      return data.message;
    },
    { onDone: () => setOpen(false) },
  );

  const needle = query.trim();
  const searchable = needle.length >= MIN_QUERY;
  // Results answer the text they were fetched for; until then, it's loading.
  const searching = searchable && found?.query !== needle;

  useEffect(() => {
    if (!searchable) return;
    let stale = false;
    const timer = setTimeout(async () => {
      let result: Found;
      try {
        const { data } = await getApiV1AdminUsers({
          client: apiClient,
          query: { role: "student", q: needle, limit: RESULTS },
          throwOnError: true,
        });
        result = {
          query: needle,
          failed: false,
          students: (data.data as AdminUser[]).map((user) => ({
            id: user.id,
            name: user.name,
            email: user.email,
          })),
        };
      } catch {
        result = { query: needle, failed: true, students: [] };
      }
      // A slower, older search must not overwrite a newer one.
      if (!stale) setFound(result);
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [needle, searchable]);

  const results = searchable && found?.query === needle ? found : null;
  const alreadyIn = new Set(enrolledIds);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setStudent(null);
          setMissing(false);
          setQuery("");
          setFound(null);
          setRollNumber("");
          setEnrolledOn("");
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
            Enroll student
          </Button>
        }
      />
      <DialogContent
        title="Enroll a student"
        description="A student can be in one section of a program per year or term."
        className="max-w-xl"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!student) {
              setMissing(true);
              return;
            }
            form.handleSubmit({
              student_id: student.id,
              roll_number: rollNumber.trim() || undefined,
              enrolled_on: enrolledOn || undefined,
            });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError}</FormAlert>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="enroll-search"
                className="text-[12.5px] font-medium"
              >
                Search students by name or email
              </label>
              <div className="relative">
                <MagnifyingGlassIcon
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  id="enroll-search"
                  type="search"
                  placeholder="At least 2 letters"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  // Enter would submit the dialog's form and enroll.
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.preventDefault();
                  }}
                  maxLength={100}
                  autoComplete="off"
                  className={cn(
                    inputClassName,
                    "pl-6 [&::-webkit-search-cancel-button]:hidden",
                  )}
                />
              </div>

              {student ? (
                <div className="flex items-center justify-between gap-3 rounded-md bg-tint px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block font-medium">{student.name}</span>
                    <span className="block text-[12.5px] text-muted-foreground">
                      {student.email}
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setStudent(null)}
                  >
                    Change
                  </Button>
                </div>
              ) : null}

              <div aria-live="polite">
                {searching ? (
                  <p className="text-sm text-muted-foreground">Searching…</p>
                ) : results?.failed ? (
                  <p className="text-sm text-destructive">
                    Couldn&apos;t search. Try again.
                  </p>
                ) : results && results.students.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No student matches
                  </p>
                ) : null}
              </div>
              {results && results.students.length > 0 ? (
                <fieldset className="flex flex-col gap-2.5">
                  <legend className="sr-only">Students found</legend>
                  <ul className="flex max-h-56 flex-col gap-2.5 overflow-y-auto pr-1">
                    {results.students.map((found) => {
                      const taken = alreadyIn.has(found.id);
                      return (
                        <li key={found.id}>
                          <label
                            htmlFor={`enroll-student-${found.id}`}
                            className="flex cursor-pointer items-start gap-2.5 has-disabled:cursor-not-allowed has-disabled:opacity-50"
                          >
                            <input
                              id={`enroll-student-${found.id}`}
                              type="radio"
                              name="enroll-student"
                              checked={student?.id === found.id}
                              disabled={taken}
                              onChange={() => {
                                setStudent(found);
                                setMissing(false);
                              }}
                              className="mt-0.5 size-4 shrink-0 cursor-[inherit] accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            />
                            <span className="flex min-w-0 flex-col text-sm">
                              <span>
                                {found.name}
                                {taken ? (
                                  <span className="text-muted-foreground">
                                    {" "}
                                    · already listed here
                                  </span>
                                ) : null}
                              </span>
                              <span className="text-[12.5px] text-muted-foreground">
                                {found.email}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                  {results.students.length >= RESULTS ? (
                    <p className="text-[12.5px] text-muted-foreground">
                      Showing the first {RESULTS}. Type more to narrow it down.
                    </p>
                  ) : null}
                </fieldset>
              ) : null}
              {missing || form.fieldErrors.student_id ? (
                <p role="alert" className="text-[12.5px] text-destructive">
                  Choose a student.
                </p>
              ) : null}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                id="enroll-roll-number"
                label="Roll number"
                value={rollNumber}
                onChange={(value) => {
                  setRollNumber(value);
                  form.clearFieldError("roll_number");
                }}
                error={form.fieldErrors.roll_number}
                maxLength={20}
              />
              <DateField
                id="enroll-enrolled-on"
                label="Enrolled on"
                value={enrolledOn}
                onChange={(value) => {
                  setEnrolledOn(value);
                  form.clearFieldError("enrolled_on");
                }}
                error={form.fieldErrors.enrolled_on}
                description="Today if left blank."
              />
            </div>

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <DialogClose
                render={<Button variant="outline" disabled={form.pending} />}
              >
                Cancel
              </DialogClose>
              <Button type="submit" pending={form.pending}>
                Enroll student
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const STATUS_CHOICES: { value: EnrollmentStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "withdrawn", label: "Withdrawn" },
  { value: "transferred", label: "Transferred" },
];

/** Changes a student's roll number or status, such as ending the enrollment. */
export function EditEnrollmentButton({
  enrollment,
}: {
  enrollment: Enrollment;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<EnrollmentStatus>(enrollment.status);
  const [rollNumber, setRollNumber] = useState(enrollment.roll_number ?? "");
  const [endedOn, setEndedOn] = useState(enrollment.ended_on ?? "");
  const form = useApiForm(
    UpdateEnrollmentBodySchema,
    async (body) => {
      const { data } = await putApiV1AdminEnrollmentsById({
        client: apiClient,
        path: { id: enrollment.id },
        body,
        throwOnError: true,
      });
      return data.message;
    },
    { onDone: () => setOpen(false) },
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Each opening starts from what's saved, not from an abandoned edit.
        if (next) {
          setStatus(enrollment.status);
          setRollNumber(enrollment.roll_number ?? "");
          setEndedOn(enrollment.ended_on ?? "");
          form.reset();
        }
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="action"
            aria-label={`Edit enrollment of ${enrollment.student_name}`}
          >
            <PencilSimpleIcon aria-hidden />
          </Button>
        }
      />
      <DialogContent
        title={enrollment.student_name}
        description={enrollment.student_email}
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit({
              status,
              roll_number: rollNumber.trim() || undefined,
              // The API refuses an end date on an active enrollment.
              ended_on: status === "active" ? undefined : endedOn || undefined,
            });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError}</FormAlert>
            <ChoiceField
              id="enrollment-status"
              legend="Status"
              value={status}
              onChange={(value) => {
                setStatus(value);
                form.clearFieldError("status");
              }}
              choices={STATUS_CHOICES}
              error={form.fieldErrors.status}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                id="enrollment-roll-number"
                label="Roll number"
                value={rollNumber}
                onChange={(value) => {
                  setRollNumber(value);
                  form.clearFieldError("roll_number");
                }}
                error={form.fieldErrors.roll_number}
                maxLength={20}
              />
              {status === "active" ? null : (
                <DateField
                  id="enrollment-ended-on"
                  label="Ended on"
                  value={endedOn}
                  onChange={(value) => {
                    setEndedOn(value);
                    form.clearFieldError("ended_on");
                  }}
                  error={form.fieldErrors.ended_on}
                  min={enrollment.enrolled_on}
                  description="Today if left blank."
                />
              )}
            </div>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <DialogClose
                render={<Button variant="outline" disabled={form.pending} />}
              >
                Cancel
              </DialogClose>
              <Button type="submit" pending={form.pending}>
                Save
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
