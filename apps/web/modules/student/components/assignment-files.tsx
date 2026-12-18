"use client";

import {
  deleteApiV1StudentAssignmentsByIdSubmissionFilesByFileId,
  getApiV1StudentAssignmentsByIdFilesByFileIdLink,
  getApiV1StudentAssignmentsByIdSubmissionFilesByFileIdLink,
  postApiV1StudentAssignmentsByIdSubmissionFiles,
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
import { MAX_SUBMISSION_FILES } from "../rules";

type Viewer = ReturnType<typeof useOpenDocument>;

function FileRow({
  assignmentId,
  file,
  viewer,
  removable,
}: {
  assignmentId: string;
  file: AssignmentFile;
  viewer: Viewer;
  removable: boolean;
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
        {removable ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            pending={remove.pending}
            disabled={readOnly}
            onClick={() =>
              remove.run(async () => {
                const { data } =
                  await deleteApiV1StudentAssignmentsByIdSubmissionFilesByFileId(
                    {
                      client: apiClient,
                      path: { id: assignmentId, fileId: file.id },
                      throwOnError: true,
                    },
                  );
                return data.message;
              })
            }
          >
            Remove<span className="sr-only"> {file.file_name}</span>
          </Button>
        ) : null}
      </div>
    </li>
  );
}

/** The files the teacher attached to the assignment: View only. */
export function TeacherFiles({
  assignmentId,
  files,
}: {
  assignmentId: string;
  files: AssignmentFile[];
}) {
  const viewer = useOpenDocument(async (fileId) => {
    const { data } = await getApiV1StudentAssignmentsByIdFilesByFileIdLink({
      client: apiClient,
      path: { id: assignmentId, fileId },
      throwOnError: true,
    });
    return data.data?.url;
  });
  if (files.length === 0) return null;

  return (
    <section aria-labelledby="teacher-files-heading" className="space-y-3">
      <h2 id="teacher-files-heading" className="text-[15px] font-semibold">
        Files
      </h2>
      <ul className="max-w-3xl divide-y divide-border border-y border-border">
        {files.map((file) => (
          <FileRow
            key={file.id}
            assignmentId={assignmentId}
            file={file}
            viewer={viewer}
            removable={false}
          />
        ))}
      </ul>
    </section>
  );
}

/**
 * The student's own files. With `editable` they can remove one or upload
 * another (up to five); a file is saved the moment it is chosen.
 */
export function SubmissionFiles({
  assignmentId,
  files,
  editable,
}: {
  assignmentId: string;
  files: AssignmentFile[];
  editable: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [uploading, startUpload] = useTransition();
  const [uploadError, setUploadError] = useState<string | null>(null);
  const viewer = useOpenDocument(async (fileId) => {
    const { data } =
      await getApiV1StudentAssignmentsByIdSubmissionFilesByFileIdLink({
        client: apiClient,
        path: { id: assignmentId, fileId },
        throwOnError: true,
      });
    return data.data?.url;
  });
  const full = files.length >= MAX_SUBMISSION_FILES;

  function upload(chosen: File) {
    const problem = checkDocumentFile(chosen);
    if (problem) {
      setUploadError(problem);
      return;
    }
    setUploadError(null);
    startUpload(async () => {
      try {
        const { data } = await postApiV1StudentAssignmentsByIdSubmissionFiles({
          client: apiClient,
          path: { id: assignmentId },
          body: { file: chosen },
          throwOnError: true,
        });
        startUpload(() => router.refresh());
        toast.success(data.message);
      } catch (caught) {
        setUploadError(uploadMessage(caught));
        // The list may be out of date (handed in from another tab): reload.
        startUpload(() => router.refresh());
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <h3 className="text-[15px] font-semibold">Your files</h3>
        {editable ? (
          <p className="text-[13px] text-muted-foreground">
            PDF, JPEG, PNG or WebP, up to 5 MB each, up to{" "}
            {MAX_SUBMISSION_FILES} files. Each file is saved as soon as you
            upload it.
          </p>
        ) : null}
      </div>
      {files.length > 0 ? (
        <ul className="max-w-3xl divide-y divide-border border-y border-border">
          {files.map((file) => (
            <FileRow
              key={file.id}
              assignmentId={assignmentId}
              file={file}
              viewer={viewer}
              removable={editable}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No files.</p>
      )}
      {editable ? (
        full ? (
          <p className="text-[13px] text-muted-foreground">
            This is the most files you can add. Remove one to add another.
          </p>
        ) : (
          <WriteControls className="space-y-1.5">
            <input
              ref={inputRef}
              type="file"
              accept={DOCUMENT_ACCEPT}
              // Opened by the Upload button, which keyboards and screen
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
        )
      ) : null}
    </div>
  );
}
