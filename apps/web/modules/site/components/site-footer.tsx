import {
  ChatCircleTextIcon,
  FacebookLogoIcon,
  InstagramLogoIcon,
  MapPinIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { SCHOOL } from "@/content/site/school";
import { formatDate } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { getPublicInstitution } from "@/lib/institution";
import {
  SchoolMark,
  schoolName,
  TodayDate,
} from "@/modules/auth/components/school-brand";
import { admissionStatus } from "../admission-status";
import { mapUrl } from "../content";
import { getPublicRounds } from "../data";
import { navSections } from "../navigation";
import { ApplyButton } from "./apply-button";
import { TextAction } from "./text-action";

const link =
  "rounded-sm underline-offset-4 outline-none transition-colors hover:text-deep-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-foreground";

const SOCIAL_ICONS: Record<string, typeof FacebookLogoIcon> = {
  Facebook: FacebookLogoIcon,
  YouTube: YoutubeLogoIcon,
  Instagram: InstagramLogoIcon,
};

/**
 * The foot of every public page, on the deep ground: an invitation to visit,
 * then how to reach the school beside every page of the site, then a thin
 * row with the year, the date and the school's social pages.
 */
export async function SiteFooter() {
  const [institution, rounds, settings] = await Promise.all([
    getPublicInstitution(),
    getPublicRounds(),
    getDateSettings(),
  ]);
  const status = admissionStatus(rounds);
  const date = (iso: string) => formatDate(iso, settings.calendar, "long");
  const invitation =
    status.state === "open"
      ? `Applications close on ${date(status.closesOn)}.`
      : status.state === "upcoming"
        ? `Applications open on ${date(status.opensOn)}.`
        : "Thinking about a place for your child?";
  const name = schoolName(institution);
  const sections = navSections();
  const address = institution?.address;
  const directions = SCHOOL.contact.mapQuery || address;

  return (
    <footer className="bg-deep text-deep-foreground">
      {/* The invitation. */}
      <div className="border-b border-white/10">
        <div className="site-wrap flex flex-col gap-6 py-12 md:flex-row md:items-end md:justify-between">
          <div className="max-w-[40ch] space-y-2">
            <p className="font-serif text-[30px] leading-tight text-balance sm:text-[36px]">
              {invitation}
            </p>
            <p className="text-[15px] text-deep-muted">
              The admissions office takes calls from Sunday to Friday and
              answers email within a school day.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            <ApplyButton
              href="/admissions"
              magnetic
              className="h-11 px-5 text-[15px] [--primary-foreground:var(--deep)] [--primary:#ffffff]"
            >
              Apply online
            </ApplyButton>
            <TextAction href="/contact" icon={ChatCircleTextIcon} tone="onDeep">
              Talk to admissions
            </TextAction>
          </div>
        </div>
      </div>

      <div className="site-wrap grid gap-12 py-14 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        {/* Reaching the school. */}
        <div className="space-y-7">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep-foreground"
          >
            <span className="rounded-md bg-white p-1">
              <SchoolMark
                name={name}
                logoUrl={institution?.logo_url}
                className="size-8"
              />
            </span>
            <span className="font-serif text-[24px] leading-tight">{name}</span>
          </Link>
          <address className="space-y-2 text-[15px] not-italic text-deep-muted">
            {address ? <p className="max-w-[32ch]">{address}</p> : null}
            {institution?.phone ? (
              <p>
                <a
                  className={`${link} text-deep-foreground`}
                  href={`tel:${institution.phone.replace(/[\s-]/g, "")}`}
                >
                  {institution.phone}
                </a>
              </p>
            ) : null}
            {institution?.email ? (
              <p>
                <a
                  className={`${link} text-deep-foreground`}
                  href={`mailto:${institution.email}`}
                >
                  {institution.email}
                </a>
              </p>
            ) : null}
            {directions ? (
              <p className="pt-1">
                <a
                  className={`${link} inline-flex items-center gap-1.5 text-deep-foreground`}
                  href={mapUrl(directions)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MapPinIcon aria-hidden className="size-4" />
                  Directions
                </a>
              </p>
            ) : null}
          </address>
          <div>
            <p className="text-[13px] font-semibold">Office hours</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-[14px]">
              {SCHOOL.contact.officeHours.map((row) => (
                <div key={row.days} className="contents">
                  <dt className="text-deep-muted">{row.days}</dt>
                  <dd>{row.hours}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Every page. */}
        <nav
          aria-label="Site"
          className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3"
        >
          {sections.map((section) => (
            <div key={section.href}>
              <p className="text-[14px] font-semibold">
                <Link className={link} href={section.href}>
                  {section.title}
                </Link>
              </p>
              <ul className="mt-3 space-y-2 text-[14px] text-deep-muted">
                {section.links.slice(1).map((item) => (
                  <li key={item.href}>
                    <Link className={link} href={item.href}>
                      {item.label}
                    </Link>
                  </li>
                ))}
                {section.href === "/contact" ? (
                  <li>
                    <Link className={link} href="/auth/login">
                      Sign in
                    </Link>
                  </li>
                ) : null}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="site-wrap flex flex-col gap-4 py-6 text-[13px] text-deep-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span>
              © {new Date().getFullYear()} {name}
            </span>
            <span>{SCHOOL.affiliation}</span>
            <TodayDate className="text-[13px] [&_.text-muted-foreground]:text-deep-muted" />
            <Link className={link} href="/credits">
              Photo credits
            </Link>
          </div>
          <ul className="flex items-center gap-1">
            {SCHOOL.social.map((item) => {
              const Icon = SOCIAL_ICONS[item.label];
              return (
                <li key={item.href}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={item.label}
                    className="inline-flex size-10 items-center justify-center rounded-md text-deep-muted outline-none transition-[color,background-color,translate] duration-200 hover:-translate-y-0.5 hover:bg-white/10 hover:text-deep-foreground focus-visible:outline-2 focus-visible:outline-deep-foreground motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    {Icon ? (
                      <Icon aria-hidden className="size-5" />
                    ) : (
                      item.label
                    )}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </footer>
  );
}
