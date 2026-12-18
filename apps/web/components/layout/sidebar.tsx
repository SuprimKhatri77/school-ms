import type { User } from "@repo/types";
import Link from "next/link";
import { homePathForRoles } from "@/lib/auth/routes";
import type { Area } from "@/lib/nav/areas";
import { AreaSwitcher } from "./area-switcher";
import { DateLeaf } from "./date-leaf";
import { SidebarNav } from "./sidebar-nav";
import { UserMenu } from "./user-menu";

/**
 * The school's crest: its initial on a stone-blue square, beside its name. It
 * leads to the user's home page.
 */
export function SchoolMark({ name, href }: { name: string; href: string }) {
  return (
    <Link
      href={href}
      className="flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
    >
      <span
        aria-hidden
        className="gloss-primary grid size-7 shrink-0 place-items-center rounded-[9px] bg-primary text-[13px] font-semibold text-primary-foreground"
      >
        {Array.from(name.trim())[0]?.toUpperCase() ?? "S"}
      </span>
      <span className="truncate text-sm font-semibold">{name}</span>
    </Link>
  );
}

/**
 * Everything in the navigation rail, top to bottom: the school, the area
 * switch, the area's pages, and at the foot today and the user. The desktop
 * rail and the phone sheet both show this.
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
    <div className="flex flex-1 flex-col gap-4 px-3 pt-4 pb-3">
      <div className="px-1">
        <SchoolMark name={schoolName} href={homePathForRoles(user.roles)} />
      </div>
      <AreaSwitcher current={area} areas={areas} />
      <SidebarNav area={area} />
      <div className="mt-auto flex flex-col gap-3 border-t border-sidebar-border pt-3">
        <DateLeaf />
        <UserMenu user={user} />
      </div>
    </div>
  );
}
