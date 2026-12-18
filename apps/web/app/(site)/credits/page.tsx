import type { Metadata } from "next";
import { PHOTO_CREDITS } from "@/content/site/photos";
import { PageHero } from "@/modules/site/components/inner-page";

export const metadata: Metadata = {
  title: "Photo credits",
  description: "Who took the photos on this site, and their licences.",
};

/**
 * The credits the photos' Creative Commons licences ask for, linked from the
 * footer.
 */
export default function CreditsPage() {
  return (
    <>
      <PageHero
        title="Photo credits"
        lead="Some photos on this site are shared under Creative Commons licences. These are their authors."
      />
      <div className="site-wrap py-14">
        <ul className="max-w-[760px] divide-y divide-border border-y border-border">
          {PHOTO_CREDITS.map((credit) => (
            <li
              key={credit.url}
              className="grid gap-1 py-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-8"
            >
              <p className="font-medium">{credit.what}</p>
              <p className="text-muted-foreground">
                <a
                  href={credit.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-sm text-link underline-offset-4 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {credit.author}
                </a>
                , {credit.licence}, via Wikimedia Commons
              </p>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
