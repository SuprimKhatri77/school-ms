"use client";

import {
  postApiV1TeacherCoursesByIdAssignments,
  putApiV1TeacherAssignmentsById,
} from "@repo/api-client";
import {
  AssignmentBodySchema,
  type AssignmentBody,
  type TeacherAssignment,
} from "@repo/types";
import { useRouter } from "next/navigation";
import { useState, type ReactElement } from "react";
import { WriteControls } from "@/components/layout/read-only";
import { ChoiceField } from "@/components/form/choice-field";
import { DateField } from "@/components/form/date-field";
import { FormAlert } from "@/components/form/form-alert";
import { TextAreaField } from "@/components/form/text-area-field";
import { TextField } from "@/components/form/text-field";
import { TimeField } from "@/components/form/time-field";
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
import { useDateSettings } from "@/providers/date-settings-provider";
import {
  assignmentValues,
  buildAssignmentInput,
  EMPTY_ASSIGNMENT_VALUES,
  LATE_POLICY_CHOICES,
  VALUE_FIELD,
  type AssignmentValues,
} from "../rules";

type Props =
  | { mode: "create"; courseId: string; trigger: ReactElement }
  | { mode: "edit"; assignment: TeacherAssignment; trigger: ReactElement };

/**
 * Adds an assignment to a course or edits one. Times are in the school's time
 * zone. A new assignment is a draft: its page opens, to attach files and
 * publish it.
 */
export function AssignmentDialog(props: Props) {
  const { trigger } = props;
  const router = useRouter();
  const settings = useDateSettings();
  const assignment = props.mode === "edit" ? props.assignment : undefined;
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<AssignmentValues>(
    assignment ? assignmentValues(assignment) : EMPTY_ASSIGNMENT_VALUES,
  );

  const form = useApiForm(
    AssignmentBodySchema,
    async (body) => {
      if (props.mode === "edit") {
        const { data } = await putApiV1TeacherAssignmentsById({
          client: apiClient,
          path: { id: props.assignment.id },
          body: body as AssignmentBody,
          throwOnError: true,
        });
        return data.message;
      }
      const { data } = await postApiV1TeacherCoursesByIdAssignments({
        client: apiClient,
        path: { id: props.courseId },
        body: body as AssignmentBody,
        throwOnError: true,
      });
      const id = data.data?.id;
      if (id) router.push(`/teacher/assignments/${id}`);
      return data.message;
    },
    { onDone: () => setOpen(false) },
  );

  function set<Field extends keyof AssignmentValues>(
    field: Field,
    value: AssignmentValues[Field],
  ) {
    setValues((current) => ({ ...current, [field]: value }));
    form.clearFieldError(VALUE_FIELD[field]);
    // A penalty needs points; the message under Points goes with the policy.
    if (field === "latePolicy") form.clearFieldError("points");
  }

  const takesLate = values.latePolicy !== "none";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setValues(
            assignment ? assignmentValues(assignment) : EMPTY_ASSIGNMENT_VALUES,
          );
          form.reset();
        }
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <WriteControls>
        <DialogTrigger render={trigger} />
      </WriteControls>
      <DialogContent
        title={assignment ? "Edit assignment" : "New assignment"}
        description={
          assignment
            ? "What students do, and by when."
            : "What students do, and by when. It stays a draft until you publish it."
        }
        className="max-w-xl"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit(buildAssignmentInput(values));
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError}</FormAlert>
            <TextField
              id="assignment-title"
              label="Title"
              value={values.title}
              onChange={(value) => set("title", value)}
              error={form.fieldErrors.title}
              maxLength={200}
              required
            />
            <TextAreaField
              id="assignment-instructions"
              label="Instructions"
              value={values.instructions}
              onChange={(value) => set("instructions", value)}
              error={form.fieldErrors.instructions}
              description="Shown to students as plain text. Optional."
              maxLength={10000}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <DateField
                id="assignment-due-on"
                label="Due date"
                value={values.dueOn}
                onChange={(value) => set("dueOn", value)}
                error={form.fieldErrors.due_on}
                required
              />
              <TimeField
                id="assignment-due-time"
                label="Due time"
                description={`The school's time (${settings.timeZone})`}
                value={values.dueTime}
                onChange={(value) => set("dueTime", value)}
                error={form.fieldErrors.due_time}
                required
              />
            </div>
            <TextField
              id="assignment-points"
              label="Points"
              value={values.points}
              onChange={(value) => set("points", value)}
              error={form.fieldErrors.points}
              description={
                assignment?.max_score != null
                  ? `Leave empty for feedback-only work. Scores up to ${assignment.max_score} are given, so points can't go below that.`
                  : "Leave empty for feedback-only work."
              }
              inputMode="numeric"
            />
            <ChoiceField
              id="assignment-late-policy"
              legend="Late work"
              value={values.latePolicy}
              onChange={(value) => set("latePolicy", value)}
              choices={LATE_POLICY_CHOICES}
              error={form.fieldErrors.late_policy}
            />
            {values.latePolicy === "penalty" ? (
              <TextField
                id="assignment-late-penalty"
                label="Penalty (%)"
                value={values.latePenalty}
                onChange={(value) => set("latePenalty", value)}
                error={form.fieldErrors.late_penalty_percent}
                description="Taken off the score of late work."
                inputMode="numeric"
              />
            ) : null}
            {takesLate ? (
              <div className="grid gap-5 sm:grid-cols-2">
                <DateField
                  id="assignment-late-until-on"
                  label="Accept late work until: date"
                  value={values.lateUntilOn}
                  onChange={(value) => set("lateUntilOn", value)}
                  error={form.fieldErrors.late_until_on}
                  min={values.dueOn || undefined}
                  description="Leave both empty to accept late work with no end."
                />
                <TimeField
                  id="assignment-late-until-time"
                  label="Accept late work until: time"
                  value={values.lateUntilTime}
                  onChange={(value) => set("lateUntilTime", value)}
                  error={form.fieldErrors.late_until_time}
                />
              </div>
            ) : null}
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <DialogClose
                render={<Button variant="outline" disabled={form.pending} />}
              >
                Cancel
              </DialogClose>
              <Button type="submit" pending={form.pending}>
                {assignment ? "Save changes" : "Add assignment"}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
