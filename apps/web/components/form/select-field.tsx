"use client";

import { Combobox } from "@base-ui/react/combobox";
import {
  CaretUpDownIcon,
  CheckIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react";
import { type ReactNode, useMemo } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { inputClassName } from "./input-class";

export type SelectOption = { value: string; label: string };
/** Options under a heading, such as time zones under their region. */
export type SelectGroup = { label: string; options: SelectOption[] };

type SelectFieldProps = {
  /** Also used as the field's name. */
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  options: readonly (SelectOption | SelectGroup)[];
  error?: string;
  description?: ReactNode;
  disabled?: boolean;
  className?: string;
  /** The search box's placeholder, such as "Search currencies". */
  searchPlaceholder?: string;
};

/** The groups Base UI renders: a heading and its options. */
type ItemGroup = { label: string; items: SelectOption[] };

/**
 * A labelled list to pick one from, as a dropdown with a search box on top.
 * The list shows about eight options and scrolls past that, so a long list
 * (currencies, time zones) never fills the screen. Typing filters by label.
 */
export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  error,
  description,
  disabled,
  className,
  searchPlaceholder = "Search",
}: SelectFieldProps) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy =
    [errorId, descriptionId].filter(Boolean).join(" ") || undefined;

  // Loose options go in one unnamed group, so the list has a single shape.
  const groups = useMemo<ItemGroup[]>(() => {
    const loose: SelectOption[] = [];
    const named: ItemGroup[] = [];
    for (const option of options) {
      if ("options" in option) {
        named.push({ label: option.label, items: option.options });
      } else {
        loose.push(option);
      }
    }
    return loose.length > 0 ? [{ label: "", items: loose }, ...named] : named;
  }, [options]);

  const selected = useMemo(
    () =>
      groups
        .flatMap((group) => group.items)
        .find((option) => option.value === value) ?? null,
    [groups, value],
  );

  return (
    <Field data-invalid={Boolean(error)} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox.Root
        items={groups}
        value={selected}
        onValueChange={(option) => {
          if (option) onChange(option.value);
        }}
        isItemEqualToValue={(item, current) => item.value === current.value}
        name={id}
        disabled={disabled}
      >
        <Combobox.Trigger
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            inputClassName,
            "flex items-center justify-between gap-2 text-left data-popup-open:border-ring data-popup-open:shadow-[inset_0_-1px_0_var(--ring)] disabled:cursor-not-allowed disabled:opacity-50",
          )}
        >
          <span className="truncate">
            <Combobox.Value placeholder="Choose…" />
          </span>
          <CaretUpDownIcon
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner
            className="z-50 outline-none"
            sideOffset={4}
            align="start"
          >
            <Combobox.Popup className="flex w-(--anchor-width) min-w-60 origin-(--transform-origin) flex-col overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-[0_8px_24px_-8px_rgb(0_0_0/0.16)] outline-none transition-[scale,opacity] duration-150 ease-out-expo data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
              <div className="relative border-b border-border">
                <MagnifyingGlassIcon
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Combobox.Input
                  placeholder={searchPlaceholder}
                  className="h-9 w-full bg-transparent pr-2.5 pl-8 text-sm outline-none placeholder:text-muted-foreground"
                />
              </div>
              <Combobox.Empty className="px-3 py-2.5 text-sm text-muted-foreground empty:hidden">
                Nothing matches.
              </Combobox.Empty>
              {/* About eight 32px rows, then it scrolls. */}
              <Combobox.List className="max-h-[17rem] overflow-y-auto overscroll-contain p-1 empty:hidden">
                {(group: ItemGroup) => (
                  <Combobox.Group
                    key={group.label || "options"}
                    items={group.items}
                  >
                    {group.label ? (
                      <Combobox.GroupLabel className="px-2 pt-2 pb-1 text-[12.5px] font-medium text-muted-foreground">
                        {group.label}
                      </Combobox.GroupLabel>
                    ) : null}
                    <Combobox.Collection>
                      {(option: SelectOption) => (
                        <Combobox.Item
                          key={option.value}
                          value={option}
                          className="flex h-8 cursor-default items-center gap-2 rounded-md px-2 text-sm outline-none select-none data-highlighted:bg-hover data-selected:font-medium"
                        >
                          <span className="min-w-0 flex-1 truncate">
                            {option.label}
                          </span>
                          <Combobox.ItemIndicator>
                            <CheckIcon
                              aria-hidden
                              className="size-4 text-primary"
                            />
                          </Combobox.ItemIndicator>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {description ? (
        <FieldDescription id={descriptionId}>{description}</FieldDescription>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}
