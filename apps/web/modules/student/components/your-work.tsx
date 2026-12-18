"use client";

import {
  postApiV1StudentAssignmentsByIdSubmissionSubmit,
  postApiV1StudentAssignmentsByIdSubmissionUnsubmit,
  putApiV1StudentAssignmentsByIdSubmission,
} from "@repo/api-client";
import { SaveSubmissionBodySchema, type StudentAssignment } from "@repo/types";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { WriteControls } from "@/components/layout/read-only";
import { FormAlert } from "@/components/form/form-alert";
import { TextAreaField } from "@/components/form/text-area-field";
import { Button } from "@/components/ui/button";
import { Status } from "@/components/ui/status";
import { apiClient } from "@/lib/api/client";
import { formatDateTime } from "@/lib/dates/dates";
import { useApiAction, useApiForm } from "@/lib/forms/use-api-action";
import { useDateSettings } from "@/providers/date-settings-provider";
import { scoreText } from "@/modules/assignments/rules";
import {
  beforePenaltyText,
  lateWarning,
  statusLabel,
  unsubmitBlockedReason,
} from "../rules";
import { SubmissionFiles } from "./assignment-files";

const BODY_MAX = 20000;

/** The answer box and Save, for work that can still change. */
function AnswerForm({
  assignmentId,
  savedBody,
  onBodyChange,
}: {
  assignmentId: string;
  savedBody: string;
  onBodyChange: (body: string) => void;
}) {
  const [body, setBody] = useState(savedBody);
  const form = useApiForm(SaveSubmissionBodySchema, async (values) => {
    const { data } = await putApiV1StudentAssignmentsByIdSubmission({
      client: apiClient,
      path: { id: assignmentId },
      body: values,
      throwOnError: true,
    });
    return data.message;
  });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit({ body });
      }}
    >
      <WriteControls className="max-w-3xl space-y-3">
        <FormAlert>{form.formError}</FormAlert>
        <TextAreaField
          id="submission-body"
          label="Your answer"
          value={body}
          onChange={(value) => {
            setBody(value);
            onBodyChange(value);
            form.clearFieldError("body");
          }}
          error={form.fieldErrors.body}
          maxLength={BODY_MAX}
        />
        <Button
          type="submit"
          variant="outline"
          size="sm"
          pending={form.pending}
          disabled={body.trim() === savedBody.trim()}
        >
          Save
        </Button>
      </WriteControls>
    </form>
  );
}

/** The returned grade: score, what the late penalty took off, feedback. */
function GradeBlock({ assignment }: { assignment: StudentAssignment }) {
  const settings = useDateSettings();
  const { grade } = assignment.submission;
  if (!grade) return null;
  const before = beforePenaltyText(grade, assignment.late_penalty_percent);
  return (
    <section aria-labelledby="grade-heading" className="space-y-2">
      <h2 id="grade-heading" className="text-[15px] font-semibold">
        Grade
      </h2>
      {grade.final_score !== null ? (
        <div>
          <p className="text-[21px] leading-7 font-semibold tabular">
            {scoreText(grade.final_score, assignment.points)}
          </p>
          {before ? (
            <p className="text-[13px] text-muted-foreground tabular">
              {before}
            </p>
          ) : null}
        </div>
      ) : null}
      {grade.feedback ? (
        <p className="max-w-prose text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
          {grade.feedback}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">No feedback.</p>
      )}
      <p className="text-[13px] text-muted-foreground">
        Returned{" "}
        <time dateTime={grade.returned_at}>
          {formatDateTime(grade.returned_at, settings)}
        </time>
      </p>
    </section>
  );
}

/**
 * The student's side of an assignment: status, their answer and files, and
 * the buttons to hand in or take back. The API's flags decide what shows.
 */
export function YourWork({
  assignment,
  lateUntil,
}: {
  assignment: StudentAssignment;
  /** The late cutoff already shown as a date and time, or null. */
  lateUntil: string | null;
}) {
  const settings = useDateSettings();
  const router = useRouter();
  const hintId = useId();
  const { submission, window } = assignment;
  const submit = useApiAction();
  const unsubmit = useApiAction();
  const [typed, setTyped] = useState(submission.body);

  const handedIn =
    submission.status === "submitted" || submission.status === "returned";
  const missed = !handedIn && window === "closed";
  // Hand in saves the typed text first, so it decides: with unsaved changes,
  // the typed text (or a file) must be there, not what was saved before.
  const unsaved = typed.trim() !== submission.body.trim();
  const canHandIn = unsaved
    ? typed.trim() !== "" || submission.files.length > 0
    : submission.can_submit;

  return (
    <>
      <GradeBlock assignment={assignment} />
      <section aria-labelledby="your-work-heading" className="space-y-4">
        <h2 id="your-work-heading" className="text-[15px] font-semibold">
          Your work
        </h2>

        <div className="space-y-1.5 text-sm">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium">
            <span>
              {submission.status === "submitted" && submission.submitted_at
                ? `Handed in ${formatDateTime(submission.submitted_at, settings)}`
                : statusLabel(submission.status)}
            </span>
            {handedIn && submission.late ? (
              <Status tone="warn">Late</Status>
            ) : null}
          </p>
          {missed ? (
            <p className="text-muted-foreground">
              The due time has passed. This work can&apos;t be handed in any
              more.
            </p>
          ) : null}
          {submission.can_edit && window === "late" ? (
            <p className="text-warn">{lateWarning(assignment, lateUntil)}</p>
          ) : null}
        </div>

        {submission.can_edit ? (
          <div className="space-y-5">
            <AnswerForm
              assignmentId={assignment.id}
              savedBody={submission.body}
              onBodyChange={setTyped}
            />
            <SubmissionFiles
              assignmentId={assignment.id}
              files={submission.files}
              editable
            />
            <WriteControls className="space-y-1.5">
              <Button
                type="button"
                pending={submit.pending}
                disabled={!canHandIn}
                aria-describedby={canHandIn ? undefined : hintId}
                onClick={() =>
                  submit.run(async () => {
                    // Save what's typed first, so Hand in never drops it.
                    if (unsaved) {
                      await putApiV1StudentAssignmentsByIdSubmission({
                        client: apiClient,
                        path: { id: assignment.id },
                        body: { body: typed.trim() },
                        throwOnError: true,
                      });
                    }
                    try {
                      const { data } =
                        await postApiV1StudentAssignmentsByIdSubmissionSubmit({
                          client: apiClient,
                          path: { id: assignment.id },
                          throwOnError: true,
                        });
                      return data.message;
                    } catch (error) {
                      // The text was saved: show it as saved.
                      if (unsaved) router.refresh();
                      throw error;
                    }
                  })
                }
              >
                Hand in
              </Button>
              {!canHandIn ? (
                <p id={hintId} className="text-[13px] text-muted-foreground">
                  Write an answer or add a file first.
                </p>
              ) : null}
            </WriteControls>
          </div>
        ) : handedIn || submission.body || submission.files.length > 0 ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <h3 className="text-[15px] font-semibold">Your answer</h3>
              {submission.body ? (
                <p className="max-w-prose text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {submission.body}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No written answer.
                </p>
              )}
            </div>
            <SubmissionFiles
              assignmentId={assignment.id}
              files={submission.files}
              editable={false}
            />
            {submission.status === "submitted" ? (
              submission.can_unsubmit ? (
                <WriteControls className="space-y-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    pending={unsubmit.pending}
                    onClick={() =>
                      unsubmit.run(async () => {
                        const { data } =
                          await postApiV1StudentAssignmentsByIdSubmissionUnsubmit(
                            {
                              client: apiClient,
                              path: { id: assignment.id },
                              throwOnError: true,
                            },
                          );
                        return data.message;
                      })
                    }
                  >
                    Take back
                  </Button>
                  <p className="text-[13px] text-muted-foreground">
                    You can change your work until the due time. Hand it in
                    again after.
                  </p>
                </WriteControls>
              ) : (
                <p className="text-[13px] text-muted-foreground">
                  {unsubmitBlockedReason(window)}
                </p>
              )
            ) : null}
          </div>
        ) : null}
      </section>
    </>
  );
}
