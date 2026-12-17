import type { User } from "@repo/types";
import Link from "next/link";
import { homePathForRoles } from "@/lib/auth/routes";
import type { Area } from "@/lib/nav/areas";
import { AreaSwitcher } from "./area-switcher";
import { DateLeaf } from "./date-leaf";
import { SidebarNav } from "./sidebar-nav";
import { UserMenu } from "./user-menu";

/**
 * The school's mark: its initial on the flag's crimson, beside its name. It
 * leads to the user's home page.
 */
export function SchoolMark({ name, href }: { name: string; href: string }) {
  return (
    <Link
      href={href}
      className="flex min-w-0 items-center gap-2.5 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
    >
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center bg-crimson font-heading text-lg font-bold text-white dark:text-sidebar"
      >
        {Array.from(name.trim())[0]?.toUpperCase() ?? "S"}
      </span>
      <span className="truncate font-heading text-lg font-semibold">
        {name}
      </span>
    </Link>
  );
}

/**
 * Everything in the navigation rail, top to bottom: the school, the area
 * switch, today, the area's pages, and the user. The desktop rail and the
 * phone sheet both show this.
 */
export function SidebarContent({
  user,
  area,
  areas,
  schoolName,
}: {
  user: User;
  area: Area;
  areas: Area[];
  schoolName: string;
}) {
  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pt-5 pb-4">
      <SchoolMark name={schoolName} href={homePathForRoles(user.roles)} />
      <AreaSwitcher current={area} areas={areas} />
      <DateLeaf />
      <SidebarNav area={area} />
      <div className="mt-auto border-t border-sidebar-border pt-3">
        <UserMenu user={user} />
      </div>
    </div>
  );
}
