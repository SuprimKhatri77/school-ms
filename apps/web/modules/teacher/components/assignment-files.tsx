"use client";

import {
  deleteApiV1TeacherAssignmentsByIdFilesByFileId,
  getApiV1TeacherAssignmentsByIdFilesByFileIdLink,
  postApiV1TeacherAssignmentsByIdFiles,
} from "@repo/api-client";
import type { AssignmentFile } from "@repo/types";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { useReadOnly, WriteControls } from "@/components/layout/read-only";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { apiClient } from "@/lib/api/client";
import { formatDateTime } from "@/lib/dates/dates";
import { useApiAction } from "@/lib/forms/use-api-action";
import {
  uploadMessage,
  useOpenDocument,
} from "@/modules/apply/components/application-documents";
import {
  checkDocumentFile,
  DOCUMENT_ACCEPT,
  formatFileSize,
} from "@/modules/apply/rules";
import { useDateSettings } from "@/providers/date-settings-provider";
import { MAX_ASSIGNMENT_FILES } from "../rules";

function FileRow({
  assignmentId,
  file,
  viewer,
}: {
  assignmentId: string;
  file: AssignmentFile;
  viewer: ReturnType<typeof useOpenDocument>;
}) {
  const readOnly = useReadOnly();
  const settings = useDateSettings();
  const remove = useApiAction();

  return (
    <li className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <p className="min-w-0 text-[13px] text-muted-foreground">
        <span className="text-sm [overflow-wrap:anywhere] text-foreground">
          {file.file_name}
        </span>{" "}
        · {formatFileSize(file.size_bytes)} ·{" "}
        <time dateTime={file.uploaded_at}>
          {formatDateTime(file.uploaded_at, settings)}
        </time>
      </p>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          pending={viewer.openingId === file.id}
          onClick={() => viewer.open(file.id)}
        >
          View<span className="sr-only"> {file.file_name}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          pending={remove.pending}
          disabled={readOnly}
          onClick={() =>
            remove.run(async () => {
              const { data } =
                await deleteApiV1TeacherAssignmentsByIdFilesByFileId({
                  client: apiClient,
                  path: { id: assignmentId, fileId: file.id },
                  throwOnError: true,
                });
              return data.message;
            })
          }
        >
          Remove<span className="sr-only"> {file.file_name}</span>
        </Button>
      </div>
    </li>
  );
}

/**
 * An assignment's attached files: view each, remove it, or upload another
 * (up to ten). A file is saved the moment it is chosen.
 */
export function AssignmentFiles({
  assignmentId,
  files,
}: {
  assignmentId: string;
  files: AssignmentFile[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [uploading, startUpload] = useTransition();
  const [uploadError, setUploadError] = useState<string | null>(null);
  const viewer = useOpenDocument(async (fileId) => {
    const { data } = await getApiV1TeacherAssignmentsByIdFilesByFileIdLink({
      client: apiClient,
      path: { id: assignmentId, fileId },
      throwOnError: true,
    });
    return data.data?.url;
  });
  const full = files.length >= MAX_ASSIGNMENT_FILES;

  function upload(chosen: File) {
    const problem = checkDocumentFile(chosen);
    if (problem) {
      setUploadError(problem);
      return;
    }
    setUploadError(null);
    startUpload(async () => {
      try {
        const { data } = await postApiV1TeacherAssignmentsByIdFiles({
          client: apiClient,
          path: { id: assignmentId },
          body: { file: chosen },
          throwOnError: true,
        });
        // After an await, the refresh needs its own transition to keep the
        // button pending until the new list is in.
        startUpload(() => router.refresh());
        toast.success(data.message);
      } catch (caught) {
        setUploadError(uploadMessage(caught));
        // The list may be out of date (another tab filled it, or the
        // assignment is gone): reload it.
        startUpload(() => router.refresh());
      }
    });
  }

  return (
    <section aria-labelledby="files-heading" className="space-y-3">
      <div className="space-y-1">
        <h2 id="files-heading" className="text-[15px] font-semibold">
          Files
        </h2>
        <p className="text-[13px] text-muted-foreground">
          PDF, JPEG, PNG or WebP, up to 5 MB each, up to {MAX_ASSIGNMENT_FILES}{" "}
          files. Each file is saved as soon as you upload it.
        </p>
      </div>
      {files.length > 0 ? (
        <ul className="max-w-3xl divide-y divide-border border-y border-border">
          {files.map((file) => (
            <FileRow
              key={file.id}
              assignmentId={assignmentId}
              file={file}
              viewer={viewer}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No files yet.</p>
      )}
      {full ? (
        <p className="text-[13px] text-muted-foreground">
          This is the most files an assignment can have. Remove one to add
          another.
        </p>
      ) : (
        <WriteControls className="space-y-1.5">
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
            aria-describedby={uploadError ? errorId : undefined}
            onClick={() => inputRef.current?.click()}
          >
            Upload a file
          </Button>
          {uploadError ? (
            <FieldError id={errorId}>{uploadError}</FieldError>
          ) : null}
        </WriteControls>
      )}
    </section>
  );
}
