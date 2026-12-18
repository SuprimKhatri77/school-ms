"use client";

import { Dialog } from "@base-ui/react/dialog";
import { NavigationMenu } from "@base-ui/react/navigation-menu";
import {
  ArrowRightIcon,
  CaretDownIcon,
  ListIcon,
  XIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { NavSection } from "../navigation";

const focus =
  "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * A panel slides in from the side the pointer came from when moving between
 * sections (Base UI sets data-activation-direction), and fades on open.
 */
const contentMotion = cn(
  "h-full w-screen transition-[opacity,translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
  "data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-150",
  "data-starting-style:data-[activation-direction=left]:-translate-x-12 data-starting-style:data-[activation-direction=right]:translate-x-12",
  "data-ending-style:data-[activation-direction=left]:translate-x-12 data-ending-style:data-[activation-direction=right]:-translate-x-12",
);

function inSection(pathname: string, section: NavSection) {
  return section.links.some(
    (link) => pathname === link.href || pathname.startsWith(`${link.href}/`),
  );
}

/**
 * The site's main navigation on wide screens: one word per section, each
 * opening a full-width panel with the section's pages. Opens on hover or
 * click, closes on Escape, and is a plain list of links to keyboards and
 * screen readers.
 */
export function SiteMenu({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname();

  return (
    <NavigationMenu.Root className="hidden lg:block" aria-label="Main">
      <NavigationMenu.List className="flex items-center">
        {sections.map((section) => {
          const current = inSection(pathname, section);
          if (section.links.length < 2) {
            return (
              <NavigationMenu.Item key={section.href}>
                <NavigationMenu.Link
                  render={<Link href={section.href} />}
                  aria-current={pathname === section.href ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center rounded-md px-3 text-[15px] transition-colors hover:text-foreground",
                    current ? "text-foreground" : "text-muted-foreground",
                    focus,
                  )}
                >
                  {section.title}
                </NavigationMenu.Link>
              </NavigationMenu.Item>
            );
          }
          return (
            <NavigationMenu.Item key={section.href}>
              <NavigationMenu.Trigger
                className={cn(
                  "group flex h-10 items-center gap-1 rounded-md px-3 text-[15px] transition-colors hover:text-foreground data-popup-open:text-foreground",
                  current ? "text-foreground" : "text-muted-foreground",
                  focus,
                )}
              >
                {section.title}
                <NavigationMenu.Icon className="transition-transform duration-200 group-data-popup-open:rotate-180 motion-reduce:transition-none">
                  <CaretDownIcon aria-hidden className="size-3" />
                </NavigationMenu.Icon>
              </NavigationMenu.Trigger>
              <NavigationMenu.Content className={contentMotion}>
                <div className="site-wrap grid gap-10 py-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
                  <div className="space-y-3">
                    <p className="font-serif text-[28px] leading-tight">
                      {section.title}
                    </p>
                    <p className="max-w-[36ch] text-[15px] text-muted-foreground">
                      {section.summary}
                    </p>
                  </div>
                  <ul className="grid content-start gap-x-10 sm:grid-cols-2 xl:grid-cols-3">
                    {section.links.map((link) => (
                      <li key={link.href} className="border-t border-border">
                        <NavigationMenu.Link
                          render={<Link href={link.href} />}
                          aria-current={
                            pathname === link.href ? "page" : undefined
                          }
                          className={cn(
                            "group/link flex items-center justify-between gap-3 rounded-sm py-3 text-[16px] transition-colors hover:text-link aria-[current=page]:text-link",
                            focus,
                          )}
                        >
                          {link.label}
                          <ArrowRightIcon
                            aria-hidden
                            className="size-4 text-muted-foreground transition-transform duration-200 group-hover/link:translate-x-0.5 motion-reduce:transition-none"
                          />
                        </NavigationMenu.Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          );
        })}
      </NavigationMenu.List>

      <NavigationMenu.Portal>
        {/*
          Fixed, not absolute: the header is sticky, so the panel belongs just
          under it in the viewport however far the page has scrolled.
        */}
        <NavigationMenu.Positioner
          side="bottom"
          align="start"
          positionMethod="fixed"
          collisionAvoidance={{ side: "none" }}
          className="z-40 !left-0 !top-[var(--site-header-height)] w-screen"
        >
          <NavigationMenu.Popup className="h-[var(--popup-height)] w-screen origin-top border-b border-border bg-background shadow-[0_24px_48px_-24px_rgb(0_0_0/0.18)] outline-none transition-[opacity,height,translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] data-ending-style:-translate-y-2 data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:-translate-y-2 data-starting-style:opacity-0 motion-reduce:transition-none">
            <NavigationMenu.Viewport className="relative h-full w-full overflow-hidden" />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  );
}

/**
 * The same navigation on phones and tablets: a menu button that opens every
 * section and page on one full-screen sheet, with the actions at the foot.
 */
export function SiteMenuSheet({
  sections,
  actions,
}: {
  sections: NavSection[];
  actions: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Menu"
        className={cn(
          "-mr-2 inline-flex size-11 items-center justify-center rounded-md text-foreground transition-[background-color,scale] duration-150 hover:bg-hover active:scale-90 motion-reduce:transition-none lg:hidden",
          focus,
        )}
      >
        <ListIcon aria-hidden className="size-6" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background outline-none transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none">
          <div className="site-wrap flex h-[var(--site-header-height)] shrink-0 items-center justify-between border-b border-border">
            <Dialog.Title className="font-serif text-xl">Menu</Dialog.Title>
            <Dialog.Close
              aria-label="Close menu"
              className={cn(
                "-mr-2 inline-flex size-11 items-center justify-center rounded-md transition-[background-color,scale,rotate] duration-200 hover:rotate-90 hover:bg-hover active:scale-90 motion-reduce:transition-none",
                focus,
              )}
            >
              <XIcon aria-hidden className="size-6" />
            </Dialog.Close>
          </div>
          <nav aria-label="Main" className="site-wrap flex-1 py-6">
            <ul className="grid gap-8 sm:grid-cols-2">
              {sections.map((section) => (
                <li key={section.href}>
                  <Link
                    href={section.href}
                    onClick={() => setOpen(false)}
                    className={cn("font-serif text-2xl", focus)}
                  >
                    {section.title}
                  </Link>
                  {section.links.length > 1 ? (
                    <ul className="mt-2">
                      {section.links.slice(1).map((link) => (
                        <li key={link.href}>
                          <Link
                            href={link.href}
                            onClick={() => setOpen(false)}
                            aria-current={
                              pathname === link.href ? "page" : undefined
                            }
                            className={cn(
                              "block rounded-sm py-1.5 text-[15px] text-muted-foreground aria-[current=page]:text-link",
                              focus,
                            )}
                          >
                            {link.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </nav>
          <div
            className="site-wrap flex flex-wrap gap-2 border-t border-border py-4"
            onClick={() => setOpen(false)}
          >
            {actions}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
