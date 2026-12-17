/**
 * The look of the app's text-like inputs, shared by the form fields: no box,
 * only a line underneath, with the text in line with its label. Focus
 * thickens the line to 2px in the accent colour (an inset shadow, so nothing
 * shifts); an error turns it red.
 */
export const inputClassName =
  "h-[34px] w-full rounded-none border-0 border-b border-border-strong bg-transparent px-0 text-sm outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground/70 hover:border-foreground/40 focus:border-ring focus:shadow-[inset_0_-1px_0_var(--ring)] aria-invalid:border-destructive aria-invalid:shadow-[inset_0_-1px_0_var(--destructive)]";
