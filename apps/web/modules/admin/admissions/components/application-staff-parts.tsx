"use client";

import {
  getApiV1AdminApplicationsByIdDocumentsByDocumentIdLink,
  postApiV1AdminApplicationsByIdNotes,
} from "@repo/api-client";
import {
  AddApplicationNoteBodySchema,
  type ApplicationDocument,
} from "@repo/types";
import { useState } from "react";
import { FormAlert } from "@/components/form/form-alert";
import { TextAreaField } from "@/components/form/text-area-field";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { useApiForm } from "@/lib/forms/use-api-action";
import { DocumentsList } from "@/modules/apply/components/application-documents";

/** The applicant's documents, opened through the staff link endpoint. */
export function StaffDocuments({
  applicationId,
  documents,
}: {
  applicationId: string;
  documents: ApplicationDocument[];
}) {
  return (
    <DocumentsList
      applicationId={applicationId}
      documents={documents}
      getLink={async (documentId) => {
        const { data } =
          await getApiV1AdminApplicationsByIdDocumentsByDocumentIdLink({
            client: apiClient,
            path: { id: applicationId, documentId },
            throwOnError: true,
          });
        return data.data?.url;
      }}
    />
  );
}

/** A note for staff on the history; applicants never see it. */
export function AddNoteForm({ applicationId }: { applicationId: string }) {
  const [note, setNote] = useState("");
  const form = useApiForm(
    AddApplicationNoteBodySchema,
    async (body) => {
      const { data } = await postApiV1AdminApplicationsByIdNotes({
        client: apiClient,
        path: { id: applicationId },
        body,
        throwOnError: true,
      });
      return data.message;
    },
    { onDone: () => setNote("") },
  );

  return (
    <form
      noValidate
      className="max-w-3xl space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit({ note });
      }}
    >
      <FormAlert>{form.formError}</FormAlert>
      <TextAreaField
        id="application-note"
        label="Add a note"
        description="Only staff see notes. Applicants never do."
        value={note}
        onChange={(value) => {
          setNote(value);
          form.clearFieldError("note");
        }}
        error={form.fieldErrors.note}
        maxLength={2000}
      />
      <Button type="submit" variant="outline" size="sm" pending={form.pending}>
        Add note
      </Button>
    </form>
  );
}
