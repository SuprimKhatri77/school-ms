import { BooksIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SearchField } from "@/components/form/search-field";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Hint } from "@/components/ui/hint";
import { Status } from "@/components/ui/status";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { cn } from "@/lib/utils";
import {
  getSubjectsPage,
  type SubjectStatusFilter,
} from "@/modules/admin/subjects/data";
import {
  AddSubjectButton,
  DeleteSubjectButton,
  EditSubjectButton,
} from "@/modules/admin/subjects/components/subject-actions";

export const metadata: Metadata = {
  title: "Subjects",
};

const FILTERS: { status: SubjectStatusFilter; label: string }[] = [
  { status: "active", label: "Active" },
  { status: "inactive", label: "Retired" },
  { status: "all", label: "All" },
];

function parseStatus(value: string | undefined): SubjectStatusFilter {
  return value === "inactive" || value === "all" ? value : "active";
}

function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1;
}

/** The list's address for a search, status and page; defaults are left out. */
function href(q: string, status: SubjectStatusFilter, page = 1): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status !== "active") params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/subjects?${query}` : "/admin/subjects";
}

function creditHours(value: number): string {
  return new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(
    value,
  );
}

export default async function SubjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireUser(ROLE_RULES["/admin"]);
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 100);
  const status = parseStatus(params.status);
  const page = parsePage(params.page);

  const { subjects, meta } = await getSubjectsPage(q, status, page);
  if (meta.total > 0 && page > meta.total_pages) {
    redirect(href(q, status, meta.total_pages));
  }

  const firstEver = meta.total === 0 && !q && status === "active";
  // Under "Active" or "Retired" every row would say the same thing.
  const showStatus = status === "all";

  return (
    <>
      <PageHeader
        title="Subjects"
        description="The catalogue each level's curriculum and each section's courses draw from."
        actions={firstEver ? undefined : <AddSubjectButton />}
      />
      {firstEver ? (
        <EmptyState
          icon={<BooksIcon />}
          title="No subjects yet"
          action={<AddSubjectButton />}
        >
          Add the subjects the school teaches, such as Mathematics or Nepali.
          Each level&apos;s curriculum is picked from this list.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <SearchField
              label="Search by code or name"
              defaultValue={q}
              keep={{ status: status === "active" ? undefined : status }}
            />
            <nav aria-label="Filter by status" className="flex gap-4 text-sm">
              {FILTERS.map((filter) => {
                const selected = filter.status === status;
                return (
                  <Link
                    key={filter.status}
                    href={href(q, filter.status)}
                    aria-current={selected ? "page" : undefined}
                    className={cn(
                      selected
                        ? "font-medium text-foreground underline decoration-primary decoration-2 underline-offset-4"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {filter.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {subjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {q
                ? `No subjects match “${q}”.`
                : status === "inactive"
                  ? "No retired subjects."
                  : "No subjects."}
            </p>
          ) : (
            <section aria-label="Subjects" className="space-y-3">
              <div className="relative overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <caption className="sr-only">Subjects</caption>
                  <thead className="bg-tint text-left text-[12.5px] font-medium text-muted-foreground">
                    <tr>
                      <th scope="col" className="h-9 px-3 font-medium">
                        Code
                      </th>
                      <th scope="col" className="h-9 px-3 font-medium">
                        Name
                      </th>
                      <th
                        scope="col"
                        className="h-9 px-3 text-right font-medium"
                      >
                        Credit hours
                      </th>
                      {showStatus ? (
                        <th scope="col" className="h-9 px-3 font-medium">
                          Status
                        </th>
                      ) : null}
                      <th scope="col" className="h-9 px-3">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {subjects.map((subject) => (
                      <tr
                        key={subject.id}
                        className="h-[46px] border-t border-border"
                      >
                        <th
                          scope="row"
                          className="px-3 text-left font-mono text-[13px] font-normal whitespace-nowrap"
                        >
                          {subject.code}
                        </th>
                        <td className="max-w-[360px] px-3 py-1.5">
                          <div className="font-medium">{subject.name}</div>
                          {subject.description ? (
                            <div className="line-clamp-1 text-[12.5px] text-muted-foreground">
                              {subject.description}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-3 text-right tabular-nums">
                          {subject.credit_hours === undefined ? (
                            <>
                              <span aria-hidden>—</span>
                              <span className="sr-only">none</span>
                            </>
                          ) : (
                            creditHours(subject.credit_hours)
                          )}
                        </td>
                        {showStatus ? (
                          <td className="px-3">
                            {subject.is_active ? (
                              <Status tone="ok">Active</Status>
                            ) : (
                              <Status tone="neutral">Retired</Status>
                            )}
                          </td>
                        ) : null}
                        <td className="px-3">
                          <span className="flex justify-end gap-0.5">
                            <Hint label="Edit">
                              <EditSubjectButton subject={subject} />
                            </Hint>
                            <Hint label="Delete: hold, or press twice">
                              <DeleteSubjectButton subject={subject} />
                            </Hint>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {meta.total_pages > 1 ? (
                <nav
                  aria-label="Pagination"
                  className="flex items-center justify-between gap-3"
                >
                  <p className="text-[13px] text-muted-foreground tabular-nums">
                    {meta.offset + 1}–{meta.offset + subjects.length} of{" "}
                    {meta.total}
                  </p>
                  <div className="flex gap-2">
                    {meta.page > 1 ? (
                      <Link
                        href={href(q, status, meta.page - 1)}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        Previous
                      </Link>
                    ) : (
                      <span
                        aria-disabled="true"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "opacity-50",
                        )}
                      >
                        Previous
                      </span>
                    )}
                    {meta.page < meta.total_pages ? (
                      <Link
                        href={href(q, status, meta.page + 1)}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        Next
                      </Link>
                    ) : (
                      <span
                        aria-disabled="true"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "opacity-50",
                        )}
                      >
                        Next
                      </span>
                    )}
                  </div>
                </nav>
              ) : null}
            </section>
          )}
        </>
      )}
    </>
  );
}
