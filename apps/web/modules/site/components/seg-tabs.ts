/**
 * Watermelon's segmented control, for Base UI Tabs: a pressed-in track, and a
 * raised white pill (Tabs.Indicator) that slides to the chosen tab. The track
 * scrolls sideways on narrow screens instead of wrapping.
 */
export const segList =
  "relative z-0 inline-flex max-w-full overflow-x-auto rounded-full bg-tint p-1 shadow-(--shadow-well) [scrollbar-width:none]";

export const segTab =
  "relative z-10 shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-[14px] whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-active:font-medium data-active:text-foreground";

export const segIndicator =
  "absolute top-1 bottom-1 left-0 -z-0 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-background shadow-(--shadow-raised) transition-[translate,width] duration-450 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/** The count after a tab's label. */
export const segCount = "ml-1 text-[11.5px] text-muted-foreground tabular-nums";
