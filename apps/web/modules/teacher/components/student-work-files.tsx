"use client";

import { getApiV1TeacherAssignmentsByIdWorkByStudentIdFilesByFileIdLink } from "@repo/api-client";
import type { AssignmentFile } from "@repo/types";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { formatDateTime } from "@/lib/dates/dates";
import { useOpenDocument } from "@/modules/apply/components/application-documents";
import { formatFileSize } from "@/modules/apply/rules";
import { useDateSettings } from "@/providers/date-settings-provider";

/** The files a student handed in, each with a View button. */
export function StudentWorkFiles({
  assignmentId,
  studentId,
  files,
}: {
  assignmentId: string;
  studentId: string;
  files: AssignmentFile[];
}) {
  const settings = useDateSettings();
  const viewer = useOpenDocument(async (fileId) => {
    const { data } =
      await getApiV1TeacherAssignmentsByIdWorkByStudentIdFilesByFileIdLink({
        client: apiClient,
        path: { id: assignmentId, studentId, fileId },
        throwOnError: true,
      });
    return data.data?.url;
  });

  if (files.length === 0) {
    return <p className="text-sm text-muted-foreground">No files.</p>;
  }
  return (
    <ul className="max-w-3xl divide-y divide-border border-y border-border">
      {files.map((file) => (
        <li
          key={file.id}
          className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
        >
          <p className="min-w-0 text-[13px] text-muted-foreground">
            <span className="text-sm [overflow-wrap:anywhere] text-foreground">
              {file.file_name}
            </span>{" "}
            · {formatFileSize(file.size_bytes)} ·{" "}
            <time dateTime={file.uploaded_at}>
              {formatDateTime(file.uploaded_at, settings)}
            </time>
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 self-start"
            pending={viewer.openingId === file.id}
            onClick={() => viewer.open(file.id)}
          >
            View<span className="sr-only"> {file.file_name}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
