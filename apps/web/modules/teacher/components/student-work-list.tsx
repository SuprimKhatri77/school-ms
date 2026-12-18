import type { StudentWorkSummary } from "@repo/types";
import Link from "next/link";
import { Status } from "@/components/ui/status";
import { formatDateTime, type DateSettings } from "@/lib/dates/dates";
import { scoreText } from "@/modules/assignments/rules";
import { workCounts, workCountsText, workStatus } from "../rules";
import { ReturnAllWorkButton } from "./return-work-button";

const dash = (what: string) => (
  <>
    <span aria-hidden className="text-muted-foreground">
      —
    </span>
    <span className="sr-only">{what}</span>
  </>
);

/** A cell's name, shown beside the value on phones, where the header row is gone. */
const Mobile = ({ children }: { children: string }) => (
  <span className="text-muted-foreground md:hidden">{children} </span>
);

function ScoreCell({
  work,
  points,
}: {
  work: StudentWorkSummary;
  points: number | null;
}) {
  if (work.final_score === null) return dash("No score");
  const penalised = work.score !== null && work.score !== work.final_score;
  return (
    <span
      title={
        penalised && work.score !== null
          ? `${scoreText(work.score, points)} before the late penalty`
          : undefined
      }
    >
      {scoreText(work.final_score, points)}
      {penalised && work.score !== null ? (
        <span className="sr-only">
          {" "}
          ({scoreText(work.score, points)} before the late penalty)
        </span>
      ) : null}
    </span>
  );
}

/**
 * The students' work on a published assignment: counts, a button to return
 * what is graded, and a table of every student (stacked rows on phones).
 */
export function StudentWorkList({
  assignmentId,
  work,
  points,
  settings,
}: {
  assignmentId: string;
  work: StudentWorkSummary[];
  points: number | null;
  settings: DateSettings;
}) {
  const counts = workCounts(work);
  const head = "h-9 px-3 font-medium";
  const cell = "md:table-cell md:px-3 md:py-0";

  return (
    <section aria-labelledby="work-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="space-y-0.5">
          <h2 id="work-heading" className="text-[15px] font-semibold">
            Students&apos; work
          </h2>
          {work.length > 0 ? (
            <p className="text-[13px] text-muted-foreground tabular">
              {workCountsText(counts)}
            </p>
          ) : null}
        </div>
        {counts.toReturn > 0 ? (
          <ReturnAllWorkButton
            assignmentId={assignmentId}
            count={counts.toReturn}
          />
        ) : null}
      </div>

      {work.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No students in the class yet.
        </p>
      ) : (
        <div className="relative rounded-lg border border-border">
          <table className="block w-full border-collapse text-sm md:table">
            <caption className="sr-only">Students&apos; work</caption>
            <thead className="sr-only bg-tint text-left text-[12.5px] font-medium text-muted-foreground md:not-sr-only md:table-header-group">
              <tr>
                <th scope="col" className={`${head} w-20`}>
                  Roll
                </th>
                <th scope="col" className={head}>
                  Name
                </th>
                <th scope="col" className={head}>
                  Status
                </th>
                <th scope="col" className={head}>
                  Handed in
                </th>
                <th scope="col" className={`${head} text-right`}>
                  Score
                </th>
              </tr>
            </thead>
            <tbody className="block md:table-row-group">
              {work.map((row) => {
                const status = workStatus(row.status);
                return (
                  <tr
                    key={row.student.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-3 py-2.5 first:border-t-0 md:table-row md:h-[42px] md:border-t md:p-0"
                  >
                    <td className={`${cell} tabular-nums md:w-20`}>
                      <Mobile>Roll</Mobile>
                      {row.student.roll_number ?? dash("No roll number")}
                    </td>
                    <th
                      scope="row"
                      className="order-first basis-full text-left font-medium md:order-none md:table-cell md:basis-auto md:px-3"
                    >
                      <Link
                        href={`/teacher/assignments/${assignmentId}/students/${row.student.id}`}
                        className="[overflow-wrap:anywhere] hover:underline"
                      >
                        {row.student.name}
                      </Link>
                      {!row.student.enrolled ? (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          (left the class)
                        </span>
                      ) : null}
                    </th>
                    <td className={cell}>
                      <Status tone={status.tone}>{status.label}</Status>
                    </td>
                    <td className={`${cell} md:whitespace-nowrap`}>
                      {row.submitted_at ? (
                        <>
                          <Mobile>Handed in</Mobile>
                          <time dateTime={row.submitted_at}>
                            {formatDateTime(row.submitted_at, settings)}
                          </time>
                          {row.late ? (
                            <Status tone="warn" className="ml-2">
                              Late
                            </Status>
                          ) : null}
                        </>
                      ) : (
                        dash("Not handed in")
                      )}
                    </td>
                    <td className={`${cell} md:text-right tabular-nums`}>
                      <Mobile>Score</Mobile>
                      <ScoreCell work={row} points={points} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
