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

/** Icons a block can show; mapped to Phosphor icons in modules/site/icons. */
export type IconName =
  | "users"
  | "chalkboard"
  | "graduation"
  | "calendar"
  | "lightbulb"
  | "heart"
  | "report"
  | "handshake"
  | "book"
  | "building"
  | "coins"
  | "bus"
  | "flask"
  | "trophy"
  | "palette"
  | "first-aid"
  | "bowl"
  | "clock"
  | "chats"
  | "compass";

/** One item of a points, steps or cards list. */
export type ListItem = {
  title: string;
  text?: string;
  /** Makes the item a card that opens this page. */
  href?: string;
  icon?: IconName;
  /** A short fact in a chip under the text, e.g. "Each term". */
  meta?: string;
  /** Cards only: the card's photo and the small label above the title. */
  photo?: Photo;
  tag?: string;
};

/** A floating card in a stage block's tray. */
export type StageCard = {
  label: string;
  /** A figure set large, with its unit in small type after it. */
  value?: string;
  unit?: string;
  /** Short labels shown as chips, e.g. the subjects. */
  tags?: string[];
  /** 0 to 1: a bar showing this share of the whole. */
  share?: number;
  note?: string;
};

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
  /**
   * Points, steps or photo cards. Points are tinted cards (a tall card on the
   * right when there is an aside); steps are a numbered timeline because
   * their order matters; cards have a photo and open a page.
   */
  | {
      kind: "list";
      heading?: string;
      intro?: string;
      style: "points" | "steps" | "cards";
      items: ListItem[];
      /** Points only: a tall card beside them, e.g. the mission. */
      aside?: {
        title: string;
        text: string;
        facts?: { label: string; value: string }[];
      };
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
  /**
   * Figure cards with a glow that follows the pointer. With `text` or
   * `links`, a headline column sits beside a two-by-two grid.
   */
  | {
      kind: "figures";
      heading?: string;
      /** A short line in a chip above the heading. */
      chip?: string;
      text?: string;
      /** The first is a button, the rest are text links. */
      links?: SiteLink[];
      items: { value: string; label: string; text?: string; icon?: IconName }[];
    }
  /** Exam results with a badge and the last few years as small bars. */
  | {
      kind: "results";
      heading?: string;
      intro?: string;
      items: {
        badge: string;
        value: string;
        unit?: string;
        title: string;
        text: string;
        /** Oldest first; bars are drawn to scale from zero. */
        years: { label: string; value: number; shown: string }[];
      }[];
    }
  /**
   * Tuition by grade band: tabs pick the band, cards show paying monthly,
   * each quarter or the whole year with its discount.
   */
  | {
      kind: "fees";
      heading: string;
      eyebrow?: string;
      bands: { label: string; monthly: number }[];
      /** E.g. 0.03 for 3% off when the year is paid at once. */
      yearDiscount: number;
      /** The other charges, as a grid under the cards. */
      extras: { title: string; text: string }[];
      note?: string;
    }
  /** A stage of the school: text, quick questions and floating fact cards. */
  | {
      kind: "stage";
      chip: string;
      heading: string;
      text: string;
      questions: { question: string; answer: string }[];
      link?: SiteLink;
      /** Up to three cards, placed around the tray. */
      cards: StageCard[];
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
