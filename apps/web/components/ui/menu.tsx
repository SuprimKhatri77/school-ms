"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { cn } from "@/lib/utils";

/**
 * The app's dropdown menu: Base UI's menu with the app's look. The popup
 * grows from the side of the trigger it opens on (--transform-origin), so it
 * reads as coming out of the button.
 */
export const Menu = MenuPrimitive.Root;
export const MenuTrigger = MenuPrimitive.Trigger;
export const MenuRadioGroup = MenuPrimitive.RadioGroup;
export const MenuGroup = MenuPrimitive.Group;

export function MenuContent({
  className,
  side = "bottom",
  align = "start",
  sideOffset = 6,
  children,
}: {
  className?: string;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  children: React.ReactNode;
}) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className="z-50 outline-none"
        side={side}
        align={align}
        sideOffset={sideOffset}
      >
        <MenuPrimitive.Popup
          className={cn(
            "min-w-56 origin-(--transform-origin) rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-[0_8px_24px_-8px_rgb(0_0_0/0.16)] outline-none transition-[scale,opacity] duration-150 ease-out-expo data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
            className,
          )}
        >
          {children}
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

const itemClassName =
  "flex h-8 cursor-default items-center gap-2.5 rounded-md px-2 text-sm outline-none select-none data-disabled:opacity-50 data-highlighted:bg-hover data-highlighted:text-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

export function MenuItem({
  className,
  ...props
}: Omit<React.ComponentProps<typeof MenuPrimitive.Item>, "className"> & {
  className?: string;
}) {
  return (
    <MenuPrimitive.Item className={cn(itemClassName, className)} {...props} />
  );
}

export function MenuLinkItem({
  className,
  ...props
}: Omit<React.ComponentProps<typeof MenuPrimitive.LinkItem>, "className"> & {
  className?: string;
}) {
  return (
    <MenuPrimitive.LinkItem
      className={cn(itemClassName, className)}
      {...props}
    />
  );
}

export function MenuRadioItem({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof MenuPrimitive.RadioItem>, "className"> & {
  className?: string;
}) {
  return (
    <MenuPrimitive.RadioItem
      className={cn(itemClassName, className)}
      {...props}
    >
      {children}
      <MenuPrimitive.RadioItemIndicator className="ml-auto size-1.5 rounded-full bg-primary" />
    </MenuPrimitive.RadioItem>
  );
}

export function MenuLabel({
  className,
  ...props
}: Omit<React.ComponentProps<typeof MenuPrimitive.GroupLabel>, "className"> & {
  className?: string;
}) {
  return (
    <MenuPrimitive.GroupLabel
      className={cn(
        "px-2 pt-1.5 pb-1 text-[12.5px] font-medium text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function MenuSeparator({ className }: { className?: string }) {
  return (
    <MenuPrimitive.Separator className={cn("my-1 h-px bg-border", className)} />
  );
}
