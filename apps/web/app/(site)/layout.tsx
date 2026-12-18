import type { Metadata } from "next";
import { plexSerif } from "@/lib/fonts";
import { getPublicInstitution } from "@/lib/institution";
import { schoolName } from "@/modules/auth/components/school-brand";
import { SiteFooter } from "@/modules/site/components/site-footer";
import { NoticeStrip } from "@/modules/site/components/notice-strip";
import { SiteHeader } from "@/modules/site/components/site-header";
import { SiteTheme } from "@/modules/site/components/site-theme";

/**
 * Page titles read "Fees | <school name>" in the browser tab and in search.
 * The tab icon is the school's uploaded logo when it has one; otherwise the
 * default crest (app/icon.svg).
 */
export async function generateMetadata(): Promise<Metadata> {
  const institution = await getPublicInstitution();
  const name = schoolName(institution);
  return {
    title: { template: `%s | ${name}`, default: name },
    ...(institution?.logo_url ? { icons: { icon: institution.logo_url } } : {}),
  };
}

/**
 * The school's public website: header, page, footer. Its headings use IBM
 * Plex Serif, which only these pages load, and it has its own palette.
 */
export default function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div
      className={`${plexSerif.variable} site-theme flex min-h-screen flex-1 flex-col text-[16px] leading-relaxed`}
    >
      <SiteTheme fontClass={plexSerif.variable} />
      <NoticeStrip />
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
