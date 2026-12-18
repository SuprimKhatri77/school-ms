import Link from "next/link";
import { getDateSettings } from "@/lib/dates/settings";
import { getStudentAssignments } from "../data";
import { todoAssignments } from "../rules";
import { AssignmentRow } from "./my-assignments";

/**
 * Up to three assignments to do, soonest due first. Renders nothing when
 * there are none, or when the list can't be loaded: the page doesn't
 * depend on it.
 */
export async function DueSoon() {
  let assignments;
  try {
    assignments = await getStudentAssignments();
  } catch {
    return null;
  }
  const todo = todoAssignments(assignments);
  if (todo.length === 0) return null;
  const settings = await getDateSettings();

  return (
    <section aria-labelledby="due-soon" className="space-y-2">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="due-soon" className="text-lg font-semibold">
          Due soon
        </h2>
        <Link
          href="/student/assignments"
          className="text-[13px] font-medium text-link hover:underline"
        >
          All assignments
        </Link>
      </div>
      <ul className="divide-y divide-border border border-border bg-card">
        {todo.slice(0, 3).map((assignment) => (
          <AssignmentRow
            key={assignment.id}
            assignment={assignment}
            settings={settings}
          />
        ))}
      </ul>
    </section>
  );
}
