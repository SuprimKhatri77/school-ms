"use client";

import {
  postApiV1AdminApplicationsByIdAccept,
  postApiV1AdminApplicationsByIdDecision,
} from "@repo/api-client";
import {
  AcceptApplicationBodySchema,
  DecideApplicationBodySchema,
  type Section,
  type StaffApplicationDetail,
} from "@repo/types";
import Link from "next/link";
import { useState } from "react";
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

type Decision = "shortlisted" | "waitlisted" | "rejected";

const DECISION_COPY: Record<
  Decision,
  { button: string; title: string; description: string; submit: string }
> = {
  shortlisted: {
    button: "Shortlist",
    title: "Shortlist this application",
    description: "The applicant is told they are on the shortlist.",
    submit: "Shortlist",
  },
  waitlisted: {
    button: "Waitlist",
    title: "Put this application on the waiting list",
    description: "The applicant is told they are on the waiting list.",
    submit: "Waitlist",
  },
  rejected: {
    button: "Reject",
    title: "Reject this application",
    description:
      "Rejecting is final: it can't be undone, and the applicant gets an email.",
    submit: "Reject application",
  },
};

const NOTE_DESCRIPTION = "Only staff see this. Applicants never do.";

/** One decision that needs no more than a note: shortlist, waitlist, reject. */
function DecisionDialog({
  applicationId,
  decision,
}: {
  applicationId: string;
  decision: Decision;
}) {
  const copy = DECISION_COPY[decision];
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const form = useApiForm(
    DecideApplicationBodySchema,
    async (body) => {
      const { data } = await postApiV1AdminApplicationsByIdDecision({
        client: apiClient,
        path: { id: applicationId },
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
        if (next) {
          setNote("");
          form.reset();
        }
        // Closing mid-save would hide the outcome.
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button variant={decision === "rejected" ? "destructive" : "outline"}>
            {copy.button}
          </Button>
        }
      />
      <DialogContent title={copy.title} description={copy.description}>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit({
              decision,
              note: note.trim() || undefined,
            });
          }}
        >
          <FieldGroup>
            <FormAlert>{form.formError}</FormAlert>
            <TextAreaField
              id={`decision-${decision}-note`}
              label="Note for staff (optional)"
              description={NOTE_DESCRIPTION}
              value={note}
              onChange={(value) => {
                setNote(value);
                form.clearFieldError("note");
              }}
              error={form.fieldErrors.note}
              maxLength={2000}
            />
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <DialogClose
                render={<Button variant="outline" disabled={form.pending} />}
              >
                Cancel
              </DialogClose>
              <Button
                type="submit"
                variant={decision === "rejected" ? "destructive" : "default"}
                pending={form.pending}
              >
                {copy.submit}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** "Name · 12/30 students", or "Name · 12 students" when it has no capacity. */
function sectionLabel(section: Section): string {
  const full =
    section.capacity !== undefined && section.student_count >= section.capacity;
  const count =
    section.capacity !== undefined
      ? `${section.student_count}/${section.capacity} students`
      : `${section.student_count} students`;
  return `${section.name} · ${count}${full ? " (full)" : ""}`;
}

/**
 * Accepts the application: the account becomes a student enrolled in the
 * chosen section. A full section stays in the list, marked, and the server
 * has the last word.
 */
function AcceptDialog({
  detail,
  sections,
}: {
  detail: StaffApplicationDetail;
  sections: Section[];
}) {
  const { round } = detail;
  const [open, setOpen] = useState(false);
  const [sectionId, setSectionId] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [note, setNote] = useState("");
  const form = useApiForm(
    AcceptApplicationBodySchema,
    async (body) => {
      const { data } = await postApiV1AdminApplicationsByIdAccept({
        client: apiClient,
        path: { id: detail.id },
        body,
        throwOnError: true,
      });
      return data.message;
    },
    { onDone: () => setOpen(false) },
  );

  const seatsFull = round.seats !== null && round.accepted >= round.seats;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setSectionId("");
          setRollNumber("");
          setNote("");
          form.reset();
        }
        if (!next && form.pending) return;
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button>Accept</Button>} />
      <DialogContent
        title="Accept this application"
        description="Accepting makes the applicant's account a student, enrolls them in the section you pick, and emails them."
        className="max-w-xl"
      >
        {sections.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm">
              There is no section to enroll them in.{" "}
              <Link
                href="/admin/sections"
                className="underline underline-offset-2 hover:text-foreground"
              >
                Create a section for {round.level.name}, {round.year.name}
                {round.term ? `, ${round.term.name}` : ""} first.
              </Link>
            </p>
            <div className="flex justify-end">
              <DialogClose render={<Button variant="outline" />}>
                Close
              </DialogClose>
            </div>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              form.handleSubmit({
                section_id: sectionId,
                roll_number: rollNumber.trim() || undefined,
                note: note.trim() || undefined,
              });
            }}
          >
            <FieldGroup>
              <FormAlert>{form.formError}</FormAlert>
              <p className="text-[13px] text-muted-foreground tabular-nums">
                {round.seats === null
                  ? `${round.accepted} accepted so far, no seat limit.`
                  : `${round.accepted} of ${round.seats} seats taken.`}
                {seatsFull ? " The round is full." : ""}
              </p>
              <SelectField
                id="accept-section"
                label="Section"
                value={sectionId}
                onChange={(value) => {
                  setSectionId(value);
                  form.clearFieldError("section_id");
                }}
                options={sections.map((section) => ({
                  value: section.id,
                  label: sectionLabel(section),
                }))}
                error={form.fieldErrors.section_id}
                searchPlaceholder="Search sections"
              />
              <TextField
                id="accept-roll-number"
                label="Roll number (optional)"
                value={rollNumber}
                onChange={(value) => {
                  setRollNumber(value);
                  form.clearFieldError("roll_number");
                }}
                error={form.fieldErrors.roll_number}
                maxLength={20}
              />
              <TextAreaField
                id="accept-note"
                label="Note for staff (optional)"
                description={NOTE_DESCRIPTION}
                value={note}
                onChange={(value) => {
                  setNote(value);
                  form.clearFieldError("note");
                }}
                error={form.fieldErrors.note}
                maxLength={2000}
              />
              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <DialogClose
                  render={<Button variant="outline" disabled={form.pending} />}
                >
                  Cancel
                </DialogClose>
                <Button type="submit" pending={form.pending}>
                  Accept and enroll
                </Button>
              </div>
            </FieldGroup>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The decisions open to this application right now, as buttons. */
export function ApplicationDecisions({
  detail,
  sections,
}: {
  detail: StaffApplicationDetail;
  sections: Section[];
}) {
  const open = new Set(detail.decisions);
  const decisions: Decision[] = ["shortlisted", "waitlisted", "rejected"];
  if (detail.decisions.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {decisions
        .filter((decision) => open.has(decision))
        .map((decision) => (
          <DecisionDialog
            key={decision}
            applicationId={detail.id}
            decision={decision}
          />
        ))}
      {open.has("accepted") ? (
        <AcceptDialog detail={detail} sections={sections} />
      ) : null}
    </div>
  );
}
