import Image from "next/image";
import Link from "next/link";
import { PHOTOS } from "@/content/site/photos";
import { formatDate } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { plexSerif } from "@/lib/fonts";
import { getPublicInstitution } from "@/lib/institution";
import { SchoolMark, schoolName } from "@/modules/auth/components/school-brand";
import { admissionStatus } from "@/modules/site/admission-status";
import { SiteTheme } from "@/modules/site/components/site-theme";
import { getPublicRounds } from "@/modules/site/data";

/**
 * Auth pages, always light like the public site (Watermelon auth-05): the
 * form beside a rounded photo card whose glass caption says where admissions
 * stand, from the admission rounds (no caption while they're closed). On
 * phones the photo sits above the form.
 */
export default async function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [institution, rounds, settings] = await Promise.all([
    getPublicInstitution(),
    getPublicRounds(),
    getDateSettings(),
  ]);
  const name = schoolName(institution);
  const photo = PHOTOS.valley;
  const status = admissionStatus(rounds);
  const date = (iso: string) => formatDate(iso, settings.calendar, "long");
  const caption =
    status.state === "open"
      ? {
          title: "Admissions are open",
          detail: `Apply by ${date(status.closesOn)}`,
        }
      : status.state === "upcoming"
        ? {
            title: "Admissions open soon",
            detail: `From ${date(status.opensOn)}`,
          }
        : null;

  return (
    <div
      className={`${plexSerif.variable} site-theme grid min-h-screen grid-cols-1 content-start gap-3.5 bg-background p-3 text-foreground lg:grid-cols-2 lg:content-stretch`}
    >
      <SiteTheme fontClass={plexSerif.variable} />
      <aside className="relative order-first h-[180px] overflow-hidden rounded-[18px] lg:order-last lg:h-auto">
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          priority
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
          style={{ objectPosition: photo.position }}
        />
        {caption ? (
          <p className="absolute inset-x-3.5 bottom-3.5 grid gap-0.5 rounded-[14px] bg-white/[0.86] px-4 py-3.5 text-[13.5px] text-foreground backdrop-blur-sm">
            <b className="font-semibold">{caption.title}</b>
            <span className="text-hi-fg">{caption.detail}</span>
          </p>
        ) : null}
      </aside>
      <div className="flex min-w-0 flex-col px-2 pt-2 pb-8 lg:px-6 lg:py-5">
        <Link
          href="/"
          className="flex w-fit min-w-0 items-center gap-2.5 rounded-md font-serif text-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <SchoolMark name={name} className="size-7" />
          <span className="truncate">{name}</span>
        </Link>
        <main className="flex flex-1 justify-center pt-6 lg:items-center lg:py-8">
          <div className="w-full max-w-[360px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
