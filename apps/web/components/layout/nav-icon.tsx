"use client";

import {
  BooksIcon,
  BuildingsIcon,
  CalendarDotsIcon,
  ChalkboardTeacherIcon,
  ClipboardTextIcon,
  GraduationCapIcon,
  type Icon,
  SquaresFourIcon,
  StackIcon,
  UserCircleIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import type { NavIcon as NavIconName } from "@/lib/nav/areas";

const ICONS: Record<NavIconName, Icon> = {
  overview: SquaresFourIcon,
  institution: BuildingsIcon,
  calendar: CalendarDotsIcon,
  programs: GraduationCapIcon,
  subjects: BooksIcon,
  sections: StackIcon,
  admissions: ClipboardTextIcon,
  users: UsersThreeIcon,
  courses: ChalkboardTeacherIcon,
  account: UserCircleIcon,
};

export function NavIcon({
  name,
  className,
}: {
  name: NavIconName;
  className?: string;
}) {
  const Component = ICONS[name];
  return <Component aria-hidden className={className} />;
}
