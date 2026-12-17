import { UsersThreeIcon } from "@phosphor-icons/react/ssr";
import { type UserRole, UserRoleSchema } from "@repo/types";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { SearchField } from "@/components/form/search-field";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Status } from "@/components/ui/status";
import { requireUser } from "@/lib/auth/require-user";
import { ROLE_RULES } from "@/lib/auth/routes";
import { formatDateTime } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { cn } from "@/lib/utils";
import { getActor, getUsersPage } from "@/modules/admin/users/data";
import { canImpersonate, ROLES, roleLabel } from "@/modules/admin/users/rules";

export const metadata: Metadata = {
  title: "Users",
};

const SearchParamsSchema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => value || undefined)
    .catch(undefined),
  role: UserRoleSchema.optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1).default(1),
});

/** The list's address for a search, role and page; defaults are left out. */
function href(q: string | undefined, role: UserRole | undefined, page = 1) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (role) params.set("role", role);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/users?${query}` : "/admin/users";
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; page?: string }>;
}) {
  await requireUser(ROLE_RULES["/admin"]);
  const { q, role, page } = SearchParamsSchema.parse(await searchParams);

  const [{ users, meta }, actor, settings] = await Promise.all([
    getUsersPage(q, role, page),
    getActor(),
    getDateSettings(),
  ]);
  if (meta.total > 0 && page > meta.total_pages) {
    redirect(href(q, role, meta.total_pages));
  }

  const firstEver = meta.total === 0 && !q && !role;
  const showHistory = actor
    ? canImpersonate(actor.roles, actor.permissions)
    : false;

  return (
    <>
      <PageHeader
        title="Users"
        description="Everyone with an account. Their roles decide which parts of the app they can open."
        actions={
          showHistory ? (
            <Link
              href="/admin/impersonations"
              className={buttonVariants({ variant: "outline" })}
            >
              View-as history
            </Link>
          ) : undefined
        }
      />
      {firstEver ? (
        <EmptyState icon={<UsersThreeIcon />} title="No users yet">
          People appear here once they have an account.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <SearchField
              label="Search by name or email"
              defaultValue={q ?? ""}
              keep={{ role }}
            />
            <nav
              aria-label="Filter by role"
              className="flex flex-wrap gap-x-4 gap-y-1 text-sm"
            >
              {[{ role: undefined, label: "All" }, ...ROLES].map((filter) => {
                const selected = filter.role === role;
                return (
                  <Link
                    key={filter.role ?? "all"}
                    href={href(q, filter.role)}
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

          {users.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {q
                ? `No users match “${q}”.`
                : role
                  ? `No users with the ${roleLabel(role).toLowerCase()} role.`
                  : "No users."}
            </p>
          ) : (
            <section aria-label="Users" className="space-y-3">
              <p className="text-[13px] text-muted-foreground tabular-nums">
                {meta.total} {meta.total === 1 ? "user" : "users"}
                {q || role ? " match" : ""}
              </p>
              <div className="relative overflow-x-auto rounded-lg border border-border">
                <table className="w-full border-collapse text-sm">
                  <caption className="sr-only">Users</caption>
                  <thead className="bg-tint text-left text-[12.5px] font-medium text-muted-foreground">
                    <tr>
                      <th scope="col" className="h-9 px-3 font-medium">
                        Name
                      </th>
                      <th scope="col" className="h-9 px-3 font-medium">
                        Roles
                      </th>
                      <th
                        scope="col"
                        className="hidden h-9 px-3 font-medium sm:table-cell"
                      >
                        Email
                      </th>
                      <th
                        scope="col"
                        className="hidden h-9 px-3 font-medium sm:table-cell"
                      >
                        Joined
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => {
                      const labels = ROLES.filter((entry) =>
                        user.roles.includes(entry.role),
                      ).map((entry) => entry.label);
                      return (
                        <tr
                          key={user.id}
                          className="h-[52px] border-t border-border"
                        >
                          <th
                            scope="row"
                            className="max-w-[320px] px-3 py-1.5 text-left font-normal"
                          >
                            <Link
                              href={`/admin/users/${user.id}`}
                              className="block truncate font-medium hover:underline"
                            >
                              {user.name}
                            </Link>
                            <div className="truncate text-[12.5px] text-muted-foreground">
                              {user.email}
                            </div>
                          </th>
                          <td className="px-3">
                            {labels.length > 0 ? (
                              labels.join(", ")
                            ) : (
                              <span className="text-muted-foreground">
                                No roles
                              </span>
                            )}
                          </td>
                          <td className="hidden px-3 sm:table-cell">
                            {user.email_verified ? (
                              <Status tone="ok">Verified</Status>
                            ) : (
                              <Status tone="warn">Not verified</Status>
                            )}
                          </td>
                          <td className="hidden px-3 whitespace-nowrap text-muted-foreground sm:table-cell">
                            {formatDateTime(user.created_at, settings)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {meta.total_pages > 1 ? (
                <nav
                  aria-label="Pagination"
                  className="flex items-center justify-between gap-3"
                >
                  <p className="text-[13px] text-muted-foreground tabular-nums">
                    {meta.offset + 1}–{meta.offset + users.length} of{" "}
                    {meta.total}
                  </p>
                  <div className="flex gap-2">
                    {meta.page > 1 ? (
                      <Link
                        href={href(q, role, meta.page - 1)}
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
                        href={href(q, role, meta.page + 1)}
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
