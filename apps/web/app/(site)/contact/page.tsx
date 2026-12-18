import {
  BusIcon,
  CoinsIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  HouseLineIcon,
} from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { PHOTOS } from "@/content/site/photos";
import { SCHOOL } from "@/content/site/school";
import { getPublicInstitution } from "@/lib/institution";
import { ArrowLink, Chip, VisitBand } from "@/modules/site/components/blocks";
import { CopyNumber } from "@/modules/site/components/copy-number";
import { PageHero } from "@/modules/site/components/inner-page";
import { mapUrl } from "@/modules/site/content";

export const metadata: Metadata = {
  title: "Contact",
  description: "Phone numbers, email, office hours and how to find the school.",
};

/** The icon on each office's card, in the order the offices are listed. */
const OFFICE_ICONS = [HouseLineIcon, FileTextIcon, CoinsIcon, BusIcon];

const link =
  "rounded-sm underline-offset-4 outline-none hover:text-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-4 border-t border-border py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-10">
      <h2 className="font-serif text-[24px] leading-tight">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/**
 * How to reach the school: the main office from the institution settings,
 * the offices people ask for by name, the hours and the way there.
 */
export default async function ContactPage() {
  const institution = await getPublicInstitution();
  const query = SCHOOL.contact.mapQuery || institution?.address || "";
  const phone = institution?.phone;
  const email = institution?.email;

  return (
    <>
      <PageHero
        title="Contact"
        lead="Call or visit the school office during office hours. We answer emails within two working days."
        photo={PHOTOS.terraces}
      />
      <div className="site-wrap grid gap-12 py-14 lg:grid-cols-[minmax(200px,1fr)_minmax(0,4fr)] lg:gap-16 lg:py-16">
        <div className="hidden lg:block" />
        <div className="min-w-0 max-w-[1100px]">
          <section className="grid gap-6 pb-10">
            <div className="grid gap-2">
              {institution?.address ? <Chip>{institution.address}</Chip> : null}
              <h2 className="font-serif text-[30px] leading-tight sm:text-[36px]">
                Who to call
              </h2>
            </div>
            {/* contact-1: one card per office, with a copy (or call) button. */}
            <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
              {SCHOOL.contact.offices.map((office, index) => {
                const Icon = OFFICE_ICONS[index] ?? HouseLineIcon;
                return (
                  <li
                    key={office.name}
                    className="flex flex-col gap-2 rounded-[20px] bg-tint p-[18px]"
                  >
                    <span
                      aria-hidden
                      className="grid size-[38px] place-items-center rounded-xl bg-background text-primary shadow-(--shadow-raised)"
                    >
                      <Icon className="size-[18px]" />
                    </span>
                    <h3 className="mt-1.5 text-[15px] font-semibold">
                      {office.name}
                    </h3>
                    <p className="min-h-[2.9em] text-[13.5px] text-muted-foreground">
                      {office.text}
                    </p>
                    <p className="text-[15px] tabular-nums">{office.phone}</p>
                    {office.email ? (
                      <a
                        href={`mailto:${office.email}`}
                        className={`${link} -mt-1 flex items-center gap-1.5 text-[13.5px] break-all text-muted-foreground`}
                      >
                        <EnvelopeSimpleIcon
                          aria-hidden
                          className="size-3.5 shrink-0"
                        />
                        {office.email}
                      </a>
                    ) : null}
                    <div className="mt-auto pt-1.5">
                      <CopyNumber number={office.phone} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-[13.5px] text-muted-foreground">
              {SCHOOL.contact.officeHours.map((row) => (
                <div key={row.days} className="flex gap-1.5">
                  <dt className="font-medium text-foreground">{row.days}</dt>
                  <dd>{row.hours}</dd>
                </div>
              ))}
            </dl>
          </section>
          <Group title="School office">
            <dl className="grid gap-x-8 gap-y-3 text-[17px] sm:grid-cols-[8rem_minmax(0,1fr)]">
              {institution?.address ? (
                <>
                  <dt className="text-muted-foreground">Address</dt>
                  <dd>{institution.address}</dd>
                </>
              ) : null}
              {phone ? (
                <>
                  <dt className="text-muted-foreground">Phone</dt>
                  <dd className="tabular-nums">
                    <a
                      className={link}
                      href={`tel:${phone.replace(/\s/g, "")}`}
                    >
                      {phone}
                    </a>
                  </dd>
                </>
              ) : null}
              {email ? (
                <>
                  <dt className="text-muted-foreground">Email</dt>
                  <dd>
                    <a className={link} href={`mailto:${email}`}>
                      {email}
                    </a>
                  </dd>
                </>
              ) : null}
            </dl>
            {query ? (
              <ArrowLink href={mapUrl(query)} className="mt-6">
                Open the map
              </ArrowLink>
            ) : null}
          </Group>

          <div className="pt-8">
            <VisitBand
              heading="Visiting the school"
              text="Visitors sign in at the gate and wait at the office. To see classes, the labs or the library, arrange a time with the admissions office first."
              link={{ href: "/admissions/visit", label: "Arrange a visit" }}
            />
          </div>
        </div>
      </div>
    </>
  );
}
