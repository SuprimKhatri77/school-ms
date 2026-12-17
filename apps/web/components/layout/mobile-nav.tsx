"use client";

import { ListIcon, XIcon } from "@phosphor-icons/react";
import { Drawer } from "@base-ui/react/drawer";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * The navigation on phones and tablets: a sheet from the left that a swipe
 * back closes. It closes itself after a link is followed.
 */
export function MobileNav({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close once the new page is showing, not on the tap, so the sheet doesn't
  // slide away from a page that hasn't changed yet.
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpen(false);
  }

  // Phones rotated to landscape can cross into the desktop layout.
  useEffect(() => {
    const query = matchMedia("(min-width: 64rem)");
    const close = () => query.matches && setOpen(false);
    query.addEventListener("change", close);
    return () => query.removeEventListener("change", close);
  }, []);

  return (
    <Drawer.Root open={open} onOpenChange={setOpen} swipeDirection="left">
      <Drawer.Trigger
        render={
          <Button variant="ghost" size="icon" aria-label="Open navigation" />
        }
      >
        <ListIcon className="size-[18px]" />
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-40 min-h-dvh bg-black opacity-[calc(0.45*(1-var(--drawer-swipe-progress,0)))] transition-opacity duration-300 ease-out-expo data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0 motion-reduce:transition-none" />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-stretch justify-start">
          <Drawer.Popup className="flex h-full w-[236px] max-w-[calc(100vw-3rem)] border-r border-sidebar-border flex-col overflow-y-auto overscroll-contain bg-sidebar text-sidebar-foreground outline-none [transform:translateX(var(--drawer-swipe-movement-x,0px))] transition-transform duration-300 ease-out-expo data-ending-style:[transform:translateX(-100%)] data-starting-style:[transform:translateX(-100%)] data-swiping:select-none motion-reduce:transition-none">
            <Drawer.Content
              className="flex flex-1 flex-col"
              // A link to the page already showing doesn't change the path;
              // close for it too. Other links close when the page changes.
              onClick={(event) => {
                const link = (event.target as Element).closest("a[href]");
                if (link && link.getAttribute("href") === pathname) {
                  setOpen(false);
                }
              }}
            >
              <div className="flex items-center justify-between px-3 pt-2">
                <Drawer.Title className="sr-only">{title}</Drawer.Title>
                <span />
                <Drawer.Close
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Close navigation"
                      className="text-sidebar-foreground hover:bg-hover hover:text-sidebar-foreground"
                    />
                  }
                >
                  <XIcon className="size-4" />
                </Drawer.Close>
              </div>
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
