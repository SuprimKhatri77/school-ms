import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findPage, PAGES } from "@/content/site/pages";
import { SiteBlocks } from "@/modules/site/components/blocks";
import { InnerBody, PageHero } from "@/modules/site/components/inner-page";

type Props = { params: Promise<{ slug: string[] }> };

/** Pages with their own route, which this one must not answer for. */
const CODED = new Set(["/admissions"]);

const pathOf = (slug: string[]) => `/${slug.join("/")}`;

// Every content page is known at build time; any other address is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(PAGES)
    .filter((path) => !CODED.has(path))
    .map((path) => ({ slug: path.slice(1).split("/") }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage(pathOf((await params).slug));
  return page ? { title: page.title, description: page.lead } : {};
}

/** An inner page of the website, from its content in content/site/pages. */
export default async function ContentPage({ params }: Props) {
  const path = pathOf((await params).slug);
  const page = CODED.has(path) ? undefined : findPage(path);
  if (!page) notFound();
  return (
    <>
      <PageHero
        title={page.title}
        lead={page.lead}
        photo={page.photo}
        path={path}
      />
      <InnerBody path={path}>
        <SiteBlocks blocks={page.blocks} />
      </InnerBody>
    </>
  );
}
