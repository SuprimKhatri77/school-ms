import { SiteFooter } from "@/modules/site/components/site-footer";
import { SiteHeader } from "@/modules/site/components/site-header";

/** The school's public website: header, page, footer. */
export default function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <SiteHeader />
      <main className="flex flex-1 flex-col gap-10 px-4 py-8 sm:px-8 lg:py-10">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
