/**
 * The look of the app's text-like inputs, shared by the form fields: no box,
 * only a line underneath, with the text in line with its label. Focus
 * thickens the line to 2px in the accent colour (an inset shadow, so nothing
 * shifts); an error turns it red.
 */
export const inputClassName =
  "h-[34px] w-full rounded-none border-0 border-b border-border-strong bg-transparent px-0 text-sm outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground/70 hover:border-foreground/40 focus:border-ring focus:shadow-[inset_0_-1px_0_var(--ring)] aria-invalid:border-destructive aria-invalid:shadow-[inset_0_-1px_0_var(--destructive)]";

/**
 * The label floats: while the field is empty and not focused it sits on the
 * line like a placeholder, and it moves up to its usual place, above the
 * line, once the field is focused, filled or autofilled. Pure CSS, so
 * autofill that React never hears about still lifts it. Raised, it sits
 * exactly where a dropdown's or date's label does, so fields in a row line
 * up. Needs the input first in the markup and the label after it, shown above
 * it with CSS order (see TextField).
 */
export const floatingLabelClassName =
  "pointer-events-none order-1 origin-top-left transition-[translate,scale,color] duration-200 ease-out-expo motion-reduce:transition-none peer-placeholder-shown:translate-y-[30px] peer-placeholder-shown:scale-[1.12] peer-placeholder-shown:font-normal peer-autofill:translate-y-0 peer-autofill:scale-100 peer-autofill:font-medium peer-focus:translate-y-0 peer-focus:scale-100 peer-focus:font-medium";
/** Muted while it stands in for a placeholder; red, wherever it sits, on an error. */
export const floatingLabelColour = {
  ok: "peer-placeholder-shown:text-muted-foreground peer-autofill:text-foreground peer-focus:text-foreground",
  error: "text-destructive",
};
