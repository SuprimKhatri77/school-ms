"use client";

import {
  deleteApiV1ApplicationsByIdDocumentsByDocumentId,
  getApiV1ApplicationsByIdDocumentsByDocumentIdLink,
  putApiV1ApplicationsByIdDocumentsByDocumentId,
} from "@repo/api-client";
import type { ApplicationDocument } from "@repo/types";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { useReadOnly } from "@/components/layout/read-only";
import { FieldError } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { getApiError } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/dates/dates";
import { useApiAction } from "@/lib/forms/use-api-action";
import { useDateSettings } from "@/providers/date-settings-provider";
import { checkDocumentFile, DOCUMENT_ACCEPT, formatFileSize } from "../rules";

/** Shown when the API didn't say what went wrong, such as when it's offline. */
const UNREACHABLE =
  "Couldn't reach the server. Check your connection and try again.";

/**
 * Opens a document's file in a new tab. The tab opens at once, in the click,
 * because browsers block a tab opened after the wait for the signed link.
 */
export function useOpenDocument(
  getLink: (documentId: string) => Promise<string | undefined>,
) {
  const [openingId, setOpeningId] = useState<string | null>(null);

  async function open(documentId: string) {
    const tab = window.open("", "_blank");
    setOpeningId(documentId);
    try {
      const url = await getLink(documentId);
      if (!url) throw new Error("No link in the answer");
      if (tab) {
        // The file's host gets no handle back to this page.
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.assign(url);
      }
    } catch (error) {
      tab?.close();
      toast.error(getApiError(error)?.message ?? UNREACHABLE);
    } finally {
      setOpeningId(null);
    }
  }

  return { openingId, open };
}

/** Fetches the applicant's own link to one of their application's files. */
function applicantLink(applicationId: string) {
  return async (documentId: string) => {
    const { data } = await getApiV1ApplicationsByIdDocumentsByDocumentIdLink({
      client: apiClient,
      path: { id: applicationId, documentId },
      throwOnError: true,
    });
    return data.data?.url;
  };
}

/** What went wrong with an upload, as one line for the row. */
export function uploadMessage(error: unknown): string {
  const api = getApiError(error);
  const status = (error as { response?: { status?: number } }).response?.status;
  if (status === 413) return "The file is over 5 MB";
  const fileError = api?.errors?.find((item) => item.field === "file");
  return fileError?.message ?? api?.message ?? UNREACHABLE;
}

/** The file a document holds: its name, size and when it was uploaded. */
function FileLine({
  file,
}: {
  file: NonNullable<ApplicationDocument["file"]>;
}) {
  const settings = useDateSettings();
  return (
    <p className="text-[13px] text-muted-foreground">
      <span className="[overflow-wrap:anywhere] text-foreground">
        {file.file_name}
      </span>{" "}
      · {formatFileSize(file.size_bytes)} ·{" "}
      <time dateTime={file.uploaded_at}>
        {formatDateTime(file.uploaded_at, settings)}
      </time>
    </p>
  );
}

/**
 * One document of a draft: what the school asks for, the file uploaded so
 * far, and the buttons to upload, replace, view or remove it. Each file is
 * saved the moment it is chosen, so the buttons don't submit the form.
 */
export function DocumentRow({
  applicationId,
  document,
  error,
  onUploaded,
  viewer,
}: {
  applicationId: string;
  document: ApplicationDocument;
  /** The form's message for this document, such as "is required". */
  error?: string;
  onUploaded: () => void;
  viewer: ReturnType<typeof useOpenDocument>;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [uploading, startUpload] = useTransition();
  const [uploadError, setUploadError] = useState<string | null>(null);
  const remove = useApiAction();
  const { file } = document;
  const shownError = uploadError ?? error;

  function upload(chosen: File) {
    const problem = checkDocumentFile(chosen);
    if (problem) {
      setUploadError(problem);
      return;
    }
    setUploadError(null);
    startUpload(async () => {
      try {
        const { data } = await putApiV1ApplicationsByIdDocumentsByDocumentId({
          client: apiClient,
          path: { id: applicationId, documentId: document.id },
          body: { file: chosen },
          throwOnError: true,
        });
        onUploaded();
        // After an await, the refresh needs its own transition to keep the
        // button pending until the new data is in.
        startUpload(() => router.refresh());
        toast.success(data.message);
      } catch (caught) {
        setUploadError(uploadMessage(caught));
        const status = (caught as { response?: { status?: number } }).response
          ?.status;
        if (status === 409) {
          toast.error(uploadMessage(caught));
          startUpload(() => router.refresh());
        }
      }
    });
  }

  function removeFile() {
    setUploadError(null);
    remove.run(async () => {
      const { data } = await deleteApiV1ApplicationsByIdDocumentsByDocumentId({
        client: apiClient,
        path: { id: applicationId, documentId: document.id },
        throwOnError: true,
      });
      return data.message;
    });
  }

  const readOnly = useReadOnly();
  const busy = readOnly || uploading || remove.pending;

  return (
    <li className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm">
          {document.name}
          {document.required ? (
            <span className="text-muted-foreground"> (required)</span>
          ) : null}
        </p>
        {document.help ? (
          <p className="text-[13px] text-muted-foreground">{document.help}</p>
        ) : null}
        {file ? (
          <FileLine file={file} />
        ) : (
          <p className="text-[13px] text-muted-foreground">No file yet</p>
        )}
        {shownError ? <FieldError id={errorId}>{shownError}</FieldError> : null}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={DOCUMENT_ACCEPT}
          // Opened by the Upload button, which is what keyboards and screen
          // readers use; this one would only be a second "Upload".
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            // Cleared so the same file can be chosen again.
            event.target.value = "";
            if (chosen) upload(chosen);
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          pending={uploading}
          disabled={busy}
          aria-invalid={Boolean(shownError)}
          aria-describedby={shownError ? errorId : undefined}
          onClick={() => inputRef.current?.click()}
        >
          {file ? "Replace" : "Upload"}
          <span className="sr-only"> {document.name}</span>
        </Button>
        {file ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              pending={viewer.openingId === document.id}
              onClick={() => viewer.open(document.id)}
            >
              View<span className="sr-only"> {document.name}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              pending={remove.pending}
              disabled={busy}
              onClick={removeFile}
            >
              Remove<span className="sr-only"> {document.name}</span>
            </Button>
          </>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The documents of a draft, inside its form. Files are saved on upload, not
 * with the form, so a draft's other edits are left alone.
 */
export function DocumentsSection({
  applicationId,
  documents,
  error,
  onUploaded,
}: {
  applicationId: string;
  documents: ApplicationDocument[];
  error: (documentId: string) => string | undefined;
  onUploaded: (documentId: string) => void;
}) {
  const viewer = useOpenDocument(applicantLink(applicationId));
  return (
    <section aria-labelledby="documents-heading" className="space-y-3">
      <div className="space-y-1">
        <h2 id="documents-heading" className="text-[15px] font-semibold">
          Documents
        </h2>
        <p className="text-[13px] text-muted-foreground">
          PDF, JPEG, PNG or WebP, up to 5 MB each. Each file is saved as soon as
          you upload it.
        </p>
      </div>
      <ul className="divide-y divide-border border-y border-border">
        {documents.map((document) => (
          <DocumentRow
            key={document.id}
            applicationId={applicationId}
            document={document}
            error={error(document.id)}
            onUploaded={() => onUploaded(document.id)}
            viewer={viewer}
          />
        ))}
      </ul>
    </section>
  );
}

/** The documents of an application that can't be changed, with a way to view each. */
export function DocumentsList({
  applicationId,
  documents,
  getLink,
}: {
  applicationId: string;
  documents: ApplicationDocument[];
  /** Fetches a signed link; the applicant's own endpoint when left out. */
  getLink?: (documentId: string) => Promise<string | undefined>;
}) {
  const viewer = useOpenDocument(getLink ?? applicantLink(applicationId));
  return (
    <section aria-labelledby="documents-heading" className="space-y-3">
      <h2 id="documents-heading" className="text-[15px] font-semibold">
        Documents
      </h2>
      <ul className="max-w-3xl divide-y divide-border border-y border-border">
        {documents.map((document) => (
          <li
            key={document.id}
            className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm">{document.name}</p>
              {document.file ? (
                <p className="text-[13px] [overflow-wrap:anywhere]">
                  {document.file.file_name}
                  <span className="text-muted-foreground">
                    {" "}
                    · {formatFileSize(document.file.size_bytes)}
                  </span>
                </p>
              ) : (
                <p className="text-[13px] text-muted-foreground">
                  Not uploaded
                </p>
              )}
            </div>
            {document.file ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 self-start"
                pending={viewer.openingId === document.id}
                onClick={() => viewer.open(document.id)}
              >
                View<span className="sr-only"> {document.name}</span>
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
