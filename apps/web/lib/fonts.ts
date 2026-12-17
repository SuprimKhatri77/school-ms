import { Crimson_Pro, JetBrains_Mono, Manrope, Mukta } from "next/font/google";

// next/font downloads these at build time and serves them from the app, so
// pages make no requests to Google. All four are under the SIL Open Font
// License, which allows that.

/** The interface. */
export const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  variable: "--font-manrope",
});

/** Page titles and the date leaf. */
export const crimsonPro = Crimson_Pro({
  subsets: ["latin", "latin-ext"],
  variable: "--font-crimson",
});

/**
 * Devanagari, for names and places written in Nepali. Second in each font
 * stack, so the browser uses it only for characters the first font lacks, and
 * not preloaded, since most pages have none.
 */
export const mukta = Mukta({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mukta",
  preload: false,
});

/** Codes and identifiers. */
export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export const fontVariables = [
  manrope.variable,
  crimsonPro.variable,
  mukta.variable,
  jetbrainsMono.variable,
].join(" ");
