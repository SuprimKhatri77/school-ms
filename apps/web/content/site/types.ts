/**
 * The shapes of the public website's content. Each school fills these in
 * when it's set up (admin editing comes later, Phase 6 CMS). The school's
 * name, address, phone and email come from the institution settings.
 *
 * Dates are Gregorian ISO strings ("2026-12-17"); pages show them in the
 * institution's calendar.
 */

/** A photo in public/site/. Width and height are the file's own. */
export type Photo = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** CSS object-position, for crops that must keep the subject in view. */
  position?: string;
};

export type SiteLink = { href: string; label: string };

/** The building blocks of an inner page, rendered top to bottom. */
export type Block =
  /** Running text, with an optional heading. */
  | { kind: "prose"; heading?: string; paragraphs: string[] }
  /** A short label on the left and a statement on the right. */
  | {
      kind: "statement";
      label: string;
      text: string;
      paragraphs?: string[];
      link?: SiteLink;
    }
  | { kind: "photo"; photo: Photo; caption?: string }
  /** Points or steps. Steps are numbered because their order matters. */
  | {
      kind: "list";
      heading?: string;
      intro?: string;
      style: "points" | "steps";
      items: { title: string; text?: string }[];
    }
  /** Plain bullet list, e.g. documents to bring. */
  | { kind: "bullets"; heading?: string; intro?: string; items: string[] }
  | {
      kind: "table";
      heading?: string;
      intro?: string;
      columns: string[];
      rows: string[][];
      /** Columns holding numbers or money: right-aligned, tabular. */
      numeric?: number[];
      note?: string;
    }
  | {
      kind: "faq";
      heading?: string;
      items: { question: string; answer: string[] }[];
    }
  | {
      kind: "people";
      heading?: string;
      intro?: string;
      people: { name: string; role: string; photo?: Photo; text?: string }[];
    }
  | {
      kind: "figures";
      heading?: string;
      items: { value: string; label: string }[];
    }
  | {
      kind: "quote";
      text: string[];
      name: string;
      role: string;
      photo?: Photo;
    }
  | { kind: "gallery"; heading?: string; photos: Photo[] }
  /** A closing invitation with one action: visit, apply, call. */
  | { kind: "action"; heading: string; text: string; link: SiteLink };

/** An inner page. Its address is its key in the pages registry. */
export type Page = {
  title: string;
  /** Shorter title for menus and the side navigation, if the title is long. */
  navTitle?: string;
  /** One or two sentences under the title; also the search description. */
  lead: string;
  photo?: Photo;
  blocks: Block[];
};

/** A top-level part of the site, with its pages in menu order. */
export type Section = {
  title: string;
  href: string;
  /** One line for the menu panel. */
  summary: string;
  /** Page addresses in this section, the overview first. */
  pages: string[];
};

export type Notice = {
  /** The page address: /notices/<slug>. Lowercase, hyphens. */
  slug: string;
  title: string;
  /** The day it was published. */
  date: string;
  category: "Notice" | "Event";
  /** Shown first and marked in the list. */
  important?: boolean;
  /** One paragraph per entry. */
  body: string[];
  /** Events only: the day it happens, a time of day and where. */
  eventDate?: string;
  time?: string;
  place?: string;
};
