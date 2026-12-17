import {
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  IBM_Plex_Sans_Devanagari,
} from "next/font/google";

// next/font downloads these at build time and serves them from the app, so
// pages make no requests to Google. IBM Plex is under the SIL Open Font
// License, which allows that.

/** The interface: every heading, label, table and number. */
export const plexSans = IBM_Plex_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-sans",
});

/**
 * Devanagari, for names and places written in Nepali. Second in the font
 * stack, so the browser uses it only for characters Plex Sans lacks, and not
 * preloaded, since most pages have none.
 */
export const plexDevanagari = IBM_Plex_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-devanagari",
  preload: false,
});

/** Codes and identifiers only, never as a look. */
export const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  preload: false,
});

export const fontVariables = [
  plexSans.variable,
  plexDevanagari.variable,
  plexMono.variable,
].join(" ");
