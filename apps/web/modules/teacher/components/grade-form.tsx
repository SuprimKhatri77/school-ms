"use client";

import {
  postApiV1TeacherAssignmentsByIdWorkByStudentIdReturn,
  putApiV1TeacherAssignmentsByIdWorkByStudentIdGrade,
} from "@repo/api-client";
import {
  GradeBodySchema,
  type StudentWork,
  type TeacherAssignment,
} from "@repo/types";
import { useState } from "react";
import { WriteControls } from "@/components/layout/read-only";
import { FormAlert } from "@/components/form/form-alert";
import { TextAreaField } from "@/components/form/text-area-field";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { formatDateTime } from "@/lib/dates/dates";
import { useApiAction, useApiForm } from "@/lib/forms/use-api-action";
import { useDateSettings } from "@/providers/date-settings-provider";
import { latePenaltyLine, parseScore } from "../rules";

const FEEDBACK_MAX = 5000;

/**
 * Score and feedback for one student's work, Save, and Return to student
 * once it is graded. The API decides what is allowed; its message is shown.
 */
export function GradeForm({
  assignment,
  work,
}: {
  assignment: Pick<
    TeacherAssignment,
    "id" | "points" | "late_policy" | "late_penalty_percent"
  >;
  work: StudentWork;
}) {
  const settings = useDateSettings();
  const studentId = work.student.id;
  const [score, setScore] = useState(
    work.score === null ? "" : String(work.score),
  );
  const [feedback, setFeedback] = useState(work.feedback);
  const returned = work.status === "returned";
  const scored = assignment.points !== null;

  const form = useApiForm(GradeBodySchema, async (body) => {
    const { data } = await putApiV1TeacherAssignmentsByIdWorkByStudentIdGrade({
      client: apiClient,
      path: { id: assignment.id, studentId },
      body,
      throwOnError: true,
    });
    return data.message;
  });
  const giveBack = useApiAction();

  const dirty =
    feedback.trim() !== work.feedback.trim() ||
    (scored && parseScore(score) !== (work.score ?? undefined));
  const penaltyLine = scored
    ? latePenaltyLine(work, assignment, parseScore(score))
    : null;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit({
          score: scored ? parseScore(score) : undefined,
          feedback: feedback.trim() || undefined,
        });
      }}
    >
      <WriteControls className="max-w-3xl space-y-4">
        <FormAlert>{form.formError}</FormAlert>
        {scored ? (
          <div className="max-w-48 space-y-1.5">
            <TextField
              id="grade-score"
              label={`Score (out of ${assignment.points})`}
              value={score}
              onChange={(value) => {
                setScore(value);
                form.clearFieldError("score");
              }}
              error={form.fieldErrors.score}
              inputMode="decimal"
              maxLength={7}
              required
            />
            {penaltyLine ? (
              <p className="text-[13px] text-warn tabular" aria-live="polite">
                {penaltyLine}
              </p>
            ) : null}
          </div>
        ) : null}
        <TextAreaField
          id="grade-feedback"
          label="Feedback"
          value={feedback}
          onChange={(value) => {
            setFeedback(value);
            form.clearFieldError("feedback");
          }}
          error={form.fieldErrors.feedback}
          description="Shown to the student when you return it."
          maxLength={FEEDBACK_MAX}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" pending={form.pending}>
            {returned ? "Save changes" : "Save grade"}
          </Button>
          {work.status === "graded" ? (
            <Button
              type="button"
              variant="outline"
              pending={giveBack.pending}
              disabled={dirty}
              onClick={() =>
                giveBack.run(async () => {
                  const { data } =
                    await postApiV1TeacherAssignmentsByIdWorkByStudentIdReturn({
                      client: apiClient,
                      path: { id: assignment.id, studentId },
                      throwOnError: true,
                    });
                  return data.message;
                })
              }
            >
              Return to student
            </Button>
          ) : null}
        </div>
        {work.status === "graded" && dirty ? (
          <p className="text-[13px] text-muted-foreground">
            Save your changes before returning it.
          </p>
        ) : null}
        {returned && work.returned_at ? (
          <p className="text-[13px] text-muted-foreground">
            Returned {formatDateTime(work.returned_at, settings)}. Changes show
            to the student at once.
          </p>
        ) : null}
        {work.graded_at && work.graded_by_name ? (
          <p className="text-[13px] text-muted-foreground">
            Graded by {work.graded_by_name},{" "}
            {formatDateTime(work.graded_at, settings)}.
          </p>
        ) : null}
      </WriteControls>
    </form>
  );
}
