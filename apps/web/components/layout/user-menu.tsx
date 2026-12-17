"use client";

import {
  CaretUpDownIcon,
  DesktopIcon,
  MoonIcon,
  ShieldCheckIcon,
  SignOutIcon,
  SunIcon,
} from "@phosphor-icons/react";
import type { User } from "@repo/types";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useRef } from "react";
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuLabel,
  MenuLinkItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { Spinner } from "@/components/ui/spinner";
import { type ThemeChoice, switchTheme } from "@/lib/theme/switch-theme";
import { useLogout } from "@/modules/auth/hooks/mutations/use-logout";

const THEMES: { value: ThemeChoice; label: string; icon: React.ReactNode }[] = [
  { value: "light", label: "Light", icon: <SunIcon /> },
  { value: "dark", label: "Dark", icon: <MoonIcon /> },
  { value: "system", label: "Same as device", icon: <DesktopIcon /> },
];

/** The first letters of the first and last names, for the avatar. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/u).filter(Boolean);
  const first = parts[0] ?? "";
  const last = parts.length > 1 ? (parts.at(-1) ?? "") : "";
  return (Array.from(first)[0] ?? "") + (Array.from(last)[0] ?? "");
}

/** The user's roles in words ("Admin, Teacher"), or their email with none. */
function roleLabel(user: User): string {
  if (user.roles.length === 0) return user.email;
  return user.roles
    .map((role) => role.charAt(0).toUpperCase() + role.slice(1))
    .join(", ");
}

/** Who is signed in, with the theme, their account page and logging out. */
export function UserMenu({ user }: { user: User }) {
  const { theme, setTheme } = useTheme();
  const logout = useLogout();
  const triggerRef = useRef<HTMLButtonElement>(null);

  function chooseTheme(next: ThemeChoice, event: React.MouseEvent) {
    // A keyboard press has no pointer position: open from the menu button.
    let origin = { x: event.clientX, y: event.clientY };
    if (origin.x === 0 && origin.y === 0 && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
    switchTheme(setTheme, next, origin);
  }

  return (
    <Menu>
      <MenuTrigger
        ref={triggerRef}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-sidebar-ring data-popup-open:bg-hover"
      >
        <span
          aria-hidden
          className="grid size-[26px] shrink-0 place-items-center rounded-full border border-border-strong bg-tint text-[11px] font-semibold"
        >
          {initials(user.name)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm leading-tight font-medium">
            {user.name}
          </span>
          <span className="truncate text-[12.5px] leading-tight text-sidebar-muted">
            {roleLabel(user)}
          </span>
        </span>
        <CaretUpDownIcon
          aria-hidden
          className="size-3.5 shrink-0 text-sidebar-muted"
        />
      </MenuTrigger>
      <MenuContent side="top" align="start" className="w-64">
        <MenuGroup>
          <MenuLabel>Theme</MenuLabel>
          <MenuRadioGroup value={theme ?? "system"}>
            {THEMES.map((option) => (
              <MenuRadioItem
                key={option.value}
                value={option.value}
                closeOnClick={false}
                onClick={(event) => chooseTheme(option.value, event)}
              >
                {option.icon}
                {option.label}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuGroup>
        <MenuSeparator />
        <MenuLinkItem render={<Link href="/dashboard" />} closeOnClick>
          <ShieldCheckIcon />
          Account and security
        </MenuLinkItem>
        <MenuItem
          closeOnClick={false}
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          {logout.isPending ? <Spinner /> : <SignOutIcon />}
          {logout.isPending ? "Logging out…" : "Log out"}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
