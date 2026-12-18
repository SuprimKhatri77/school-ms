import { EnvelopeSimpleIcon, PhoneIcon } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { PHOTOS } from "@/content/site/photos";
import { SCHOOL } from "@/content/site/school";
import { getPublicInstitution } from "@/lib/institution";
import { ArrowLink } from "@/modules/site/components/blocks";
import { PageHero } from "@/modules/site/components/inner-page";
import { TextAction } from "@/modules/site/components/text-action";
import { mapUrl } from "@/modules/site/content";

export const metadata: Metadata = {
  title: "Contact",
  description: "Phone numbers, email, office hours and how to find the school.",
};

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
        <div className="max-w-[1100px]">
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

          <Group title="Office hours">
            <dl className="grid gap-x-8 gap-y-3 text-[17px] sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
              {SCHOOL.contact.officeHours.map((row) => (
                <div key={row.days} className="contents">
                  <dt className="text-muted-foreground">{row.days}</dt>
                  <dd>{row.hours}</dd>
                </div>
              ))}
            </dl>
          </Group>

          <Group title="Offices">
            <ul className="grid gap-3 sm:grid-cols-2">
              {SCHOOL.contact.offices.map((office) => (
                <li key={office.name} className="rounded-[28px] bg-tint p-1.5">
                  <div className="flex h-full flex-col gap-3 rounded-[22px] bg-background p-5 shadow-(--shadow-raised)">
                    <span className="grid size-11 place-items-center rounded-2xl bg-tint text-primary shadow-(--shadow-well)">
                      <PhoneIcon aria-hidden className="size-5" />
                    </span>
                    <h3 className="font-serif text-[20px] leading-snug">
                      {office.name}
                    </h3>
                    <p className="tabular-nums text-muted-foreground">
                      {office.phone}
                    </p>
                    {office.email ? (
                      <TextAction
                        href={`mailto:${office.email}`}
                        icon={EnvelopeSimpleIcon}
                        className="mt-auto self-start"
                      >
                        {office.email}
                      </TextAction>
                    ) : (
                      <TextAction
                        href={`tel:${office.phone.replace(/[\s-]/g, "")}`}
                        icon={PhoneIcon}
                        className="mt-auto self-start"
                      >
                        Call
                      </TextAction>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Group>

          <Group title="Visiting">
            <div className="max-w-[68ch] space-y-4 text-[17px]">
              <p>
                Visitors sign in at the gate and wait at the office. To see
                classes, the labs or the library, arrange a time with the
                admissions office first.
              </p>
              <ArrowLink href="/admissions/visit">Arrange a visit</ArrowLink>
            </div>
          </Group>
        </div>
      </div>
    </>
  );
}
