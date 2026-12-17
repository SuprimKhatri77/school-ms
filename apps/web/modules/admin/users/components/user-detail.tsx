import { ArrowLeftIcon } from "@phosphor-icons/react/ssr";
import type { AdminUserDetail } from "@repo/types";
import Link from "next/link";
import {
  LoadingRegion,
  Skeleton,
  SkeletonText,
} from "@/components/ui/skeleton";
import { Status } from "@/components/ui/status";
import { formatDateTime, type DateSettings } from "@/lib/dates/dates";
import type { Actor, getImpersonationsPage } from "../data";
import {
  canImpersonate,
  impersonationOutcome,
  mayImpersonateTarget,
  ROLES,
  roleLabel,
} from "../rules";
import { UserPermission } from "./user-permission";
import { UserRolesForm } from "./user-roles-form";
import { ViewAsButton } from "./view-as-dialog";

/** Back to the list. */
export function BackToUsers() {
  return (
    <Link
      href="/admin/users"
      className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon aria-hidden className="size-3.5" />
      Users
    </Link>
  );
}

type Views = Awaited<ReturnType<typeof getImpersonationsPage>>;

type HistoryEntry = { id: string; text: string; by?: string; at: string };

/** Role and permission changes in one list, newest first. */
function historyOf(user: AdminUserDetail): HistoryEntry[] {
  const roles = user.role_events.map((event) => ({
    id: `role-${event.id}`,
    text:
      event.action === "granted"
        ? `Given the ${roleLabel(event.role)} role`
        : `${roleLabel(event.role)} role removed`,
    by: event.actor_name,
    at: event.created_at,
  }));
  const permissions = user.permission_events.map((event) => ({
    id: `permission-${event.id}`,
    text:
      event.action === "granted"
        ? "Allowed to view as others"
        : "No longer allowed to view as others",
    by: event.actor_name,
    at: event.created_at,
  }));
  return [...roles, ...permissions].sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  );
}

/** How many changes show before the rest fold away. */
const RECENT_HISTORY = 8;

function HistoryList({
  entries,
  settings,
}: {
  entries: HistoryEntry[];
  settings: DateSettings;
}) {
  return (
    <ul className="divide-y divide-border">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-col gap-0.5 py-2.5 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
        >
          <p className="min-w-0">
            {entry.text}{" "}
            <span className="text-muted-foreground">
              by {entry.by ?? "the system"}
            </span>
          </p>
          <p className="shrink-0 text-[12.5px] text-muted-foreground tabular">
            {formatDateTime(entry.at, settings)}
          </p>
        </li>
      ))}
    </ul>
  );
}

/**
 * One user as their own page: their roles, whether they may view as others,
 * and what changed lately, under a header with their facts.
 */
export function UserDetailView({
  user,
  actor,
  settings,
  views,
  viewing,
}: {
  user: AdminUserDetail;
  actor: Actor;
  settings: DateSettings;
  /** Null when the actor can't see impersonations. */
  views: Views;
  /** Whether the signed-in admin is viewing as someone right now. */
  viewing: boolean;
}) {
  const isSelf = actor.id === user.id;
  const isSuperadmin = actor.roles.includes("superadmin");
  const showViewAs =
    canImpersonate(actor.roles, actor.permissions) &&
    mayImpersonateTarget(actor.roles, user.roles) &&
    !isSelf &&
    !viewing;
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;
  const history = historyOf(user);

  const facts = [
    {
      label: "Email",
      value: user.email_verified ? (
        <Status tone="ok">Verified</Status>
      ) : (
        <Status tone="warn">Not verified</Status>
      ),
    },
    { label: "Joined", value: formatDateTime(user.created_at, settings) },
    {
      label: "Roles",
      value:
        user.roles.length > 0
          ? ROLES.filter((entry) => user.roles.includes(entry.role))
              .map((entry) => entry.label)
              .join(", ")
          : "No roles",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <BackToUsers />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[21px] leading-7 font-semibold tracking-[-0.01em] break-words">
            {user.name}
            {isSelf ? (
              <span className="ml-2 text-[13px] font-normal tracking-normal text-muted-foreground">
                This is you
              </span>
            ) : null}
          </h1>
          <p className="text-sm break-all text-muted-foreground">
            {user.email}
          </p>
        </div>
        {showViewAs ? (
          <div className="shrink-0">
            <ViewAsButton user={user} firstName={firstName} />
          </div>
        ) : null}
      </header>

      <dl className="flex flex-wrap gap-x-7 gap-y-2">
        {facts.map((fact) => (
          <div key={fact.label} className="grid">
            <dt className="text-[12.5px] text-muted-foreground">
              {fact.label}
            </dt>
            <dd className="text-[15px] font-semibold tabular">{fact.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="roles-heading" className="space-y-3">
            <div>
              <h2 id="roles-heading" className="text-[15px] font-semibold">
                Roles
              </h2>
              <p className="text-sm text-muted-foreground">
                Roles decide which parts of the app they can open. Changes apply
                on their next page load.
              </p>
            </div>
            <UserRolesForm
              // A saved change comes back as new props; remount to start from them.
              key={user.roles.join()}
              user={user}
              actorId={actor.id}
              actorIsSuperadmin={isSuperadmin}
            />
          </section>

          <section aria-labelledby="permission-heading" className="space-y-3">
            <h2 id="permission-heading" className="text-[15px] font-semibold">
              Viewing as others
            </h2>
            <UserPermission user={user} actorIsSuperadmin={isSuperadmin} />
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="history-heading" className="space-y-3">
            <h2 id="history-heading" className="text-[15px] font-semibold">
              History
            </h2>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">No changes yet.</p>
            ) : (
              <>
                <HistoryList
                  entries={history.slice(0, RECENT_HISTORY)}
                  settings={settings}
                />
                {history.length > RECENT_HISTORY ? (
                  <details className="group">
                    <summary className="cursor-pointer text-[13px] font-medium text-muted-foreground hover:text-foreground">
                      <span className="group-open:hidden">
                        Show {history.length - RECENT_HISTORY} older
                      </span>
                      <span className="hidden group-open:inline">
                        Hide older
                      </span>
                    </summary>
                    <HistoryList
                      entries={history.slice(RECENT_HISTORY)}
                      settings={settings}
                    />
                  </details>
                ) : null}
              </>
            )}
          </section>

          {/* An admin who isn't a superadmin sees only their own sessions, and
            nobody views as themselves, so on their own page it's always empty. */}
          {views && !(isSelf && !isSuperadmin) ? (
            <section aria-labelledby="views-heading" className="space-y-3">
              <div>
                <h2 id="views-heading" className="text-[15px] font-semibold">
                  Viewed as
                </h2>
                {isSuperadmin ? null : (
                  <p className="text-sm text-muted-foreground">
                    Only the times you viewed as them.
                  </p>
                )}
              </div>
              {views.sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {isSuperadmin
                    ? `No one has viewed as ${firstName} yet.`
                    : `You haven't viewed as ${firstName} yet.`}
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {views.sessions.map((session) => {
                    const outcome = impersonationOutcome(session);
                    return (
                      <li
                        key={session.id}
                        className="space-y-0.5 py-2.5 text-sm"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                          <p className="min-w-0">
                            <span className="font-medium">
                              {session.actor.name}
                            </span>{" "}
                            <span className="text-[12.5px] text-muted-foreground tabular">
                              {formatDateTime(session.started_at, settings)}
                            </span>
                          </p>
                          <Status tone={outcome.tone}>{outcome.label}</Status>
                        </div>
                        <p className="break-words text-muted-foreground">
                          {session.reason}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
              {views.meta.total > views.sessions.length ? (
                <Link
                  href={`/admin/impersonations?user=${user.id}`}
                  className="inline-block text-[13px] font-medium underline underline-offset-2 hover:text-foreground"
                >
                  See all {views.meta.total}
                </Link>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function UserDetailSkeleton() {
  return (
    <LoadingRegion label="the user" className="flex flex-col gap-6">
      <SkeletonText className="w-14" />
      <div className="flex justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-44" />
          <SkeletonText className="w-56" />
        </div>
        <Skeleton className="h-[34px] w-28" />
      </div>
      <div className="flex gap-7">
        {[0, 1, 2].map((fact) => (
          <div key={fact} className="space-y-1.5">
            <SkeletonText className="h-3 w-12" />
            <SkeletonText className="h-4 w-20" />
          </div>
        ))}
      </div>
      <div className="space-y-3">
        <SkeletonText className="h-4 w-16" />
        {[0, 1, 2, 3].map((row) => (
          <SkeletonText key={row} className="w-56" />
        ))}
      </div>
      <div className="divide-y divide-border">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-6 py-3">
            <SkeletonText className="w-48" />
            <SkeletonText className="w-24" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
