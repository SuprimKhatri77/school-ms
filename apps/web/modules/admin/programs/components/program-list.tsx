import { GraduationCapIcon } from "@phosphor-icons/react/ssr";
import { EmptyState } from "@/components/states/empty-state";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { getPrograms } from "../data";
import { AddProgramButton } from "./program-dialogs";
import { ProgramListLink } from "./program-list-link";

const levels = (count: number) => (count === 1 ? "1 level" : `${count} levels`);

/** Every program in the column beside the pane; each opens in the pane. */
export async function ProgramList() {
  const programs = await getPrograms();

  if (programs.length === 0) {
    return (
      <div className="p-3">
        <EmptyState
          icon={<GraduationCapIcon />}
          title="No programs yet"
          action={<AddProgramButton />}
        >
          Add what the school teaches, such as School or BSc CSIT. Its levels,
          sections and enrollment all hang off it.
        </EmptyState>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-0.5">
      {programs.map((program) => (
        <li key={program.id}>
          <ProgramListLink programId={program.id}>
            <span className="flex items-center gap-2 text-sm font-semibold">
              {program.name}
              {program.is_active ? null : (
                <Status tone="neutral">Retired</Status>
              )}
            </span>
            <span className="text-[12.5px] text-muted-foreground">
              {program.code} ·{" "}
              {program.advances_by === "year" ? "Every year" : "Every term"} ·{" "}
              {levels(program.level_count)}
            </span>
          </ProgramListLink>
        </li>
      ))}
    </ul>
  );
}

/** The list's rows while the programs load. */
export function ProgramListSkeleton() {
  return (
    <LoadingRegion label="the programs">
      <div className="divide-y divide-border">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex flex-col gap-1.5 px-4 py-3">
            <Skeleton className="h-4 w-24" />
            <SkeletonText className="w-44" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
