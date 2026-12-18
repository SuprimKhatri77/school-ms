import type { Photo } from "./types";

/**
 * Sample photos, until the school uploads its own (Phase 6 CMS). They live in
 * public/site/sample/ and come from Wikimedia Commons; the CC BY and CC BY-SA
 * ones must be credited, which the footer does from PHOTO_CREDITS.
 */
export const PHOTOS = {
  valley: {
    src: "/site/sample/valley-1.jpg",
    alt: "Terraced green hills with scattered houses, and a range of snow mountains under a clear sky",
    width: 1800,
    height: 1199,
    position: "50% 70%",
  },
  terraces: {
    src: "/site/sample/valley-2.jpg",
    alt: "Terraced fields below a hillside of white houses on the edge of the Kathmandu valley",
    width: 1800,
    height: 1012,
  },
  hillsides: {
    src: "/site/sample/valley-3.jpg",
    alt: "Hundreds of terraces on hillsides in soft morning light",
    width: 1800,
    height: 1199,
  },
  blackboard: {
    src: "/site/sample/classroom.jpg",
    alt: "Mathematics formulas written in chalk on a blackboard",
    width: 1800,
    height: 1350,
  },
  books: {
    src: "/site/sample/library.jpg",
    alt: "A row of old books on a wooden shelf",
    width: 1800,
    height: 1199,
  },
  lab: {
    src: "/site/sample/lab.jpg",
    alt: "Glass pipettes and a thermometer standing in a laboratory rack",
    width: 1800,
    height: 1214,
  },
  football: {
    src: "/site/sample/sport.jpg",
    alt: "A football resting on a grass pitch",
    width: 1800,
    height: 1350,
  },
  writing: {
    src: "/site/sample/writing.jpg",
    alt: "A hand writing with a pencil in a spiral notebook",
    width: 1800,
    height: 1199,
    position: "30% 40%",
  },
  pencils: {
    src: "/site/sample/art.jpg",
    alt: "A row of coloured pencils on a pink surface",
    width: 1800,
    height: 1191,
    position: "20% 50%",
  },
} satisfies Record<string, Photo>;

/** Credits the licences require, shown in the footer. */
export const PHOTO_CREDITS: {
  what: string;
  author: string;
  licence: string;
  url: string;
}[] = [
  {
    what: "Hills",
    author: "Uwe Gille",
    licence: "CC BY-SA 4.0",
    url: "https://commons.wikimedia.org/wiki/File:Kathmandu_valley2.jpg",
  },
  {
    what: "Terraced fields",
    author: "Bijay Chaurasia",
    licence: "CC BY-SA 4.0",
    url: "https://commons.wikimedia.org/wiki/File:Terrace_farming_in_Tarakeshwor,_Kathmandu_Nepal_2026-070A9415.jpg",
  },
  {
    what: "Terraced hillsides",
    author: "Everhard van Eimeren",
    licence: "CC BY-SA 4.0",
    url: "https://commons.wikimedia.org/wiki/File:Terraced_agricultural_landscape_with_hundreds_of_terraces_on_the_hills_of_Dhading_Nepal_25Apr2008.jpg",
  },
  {
    what: "Laboratory",
    author: "Sarka Na kopci",
    licence: "CC BY-SA 4.0",
    url: "https://commons.wikimedia.org/wiki/File:Test_tubes_in_a_laboratory.jpg",
  },
  {
    what: "Football",
    author: "Speedrunz",
    licence: "CC BY 4.0",
    url: "https://commons.wikimedia.org/wiki/File:Soccer_ball_on_grass.jpg",
  },
];
