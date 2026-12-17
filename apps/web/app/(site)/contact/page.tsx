import type { Metadata } from "next";
import { siteContent } from "@/content/site";
import { getPublicInstitution } from "@/lib/institution";
import { PageHeader } from "@/modules/site/components/page-header";
import { mapUrl } from "@/modules/site/content";

export const metadata: Metadata = { title: "Contact" };

const linkClass =
  "rounded-sm text-link underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring";

/** How to reach the office: details from the institution settings, hours from the content file. */
export default async function ContactPage() {
  const institution = await getPublicInstitution();
  const { officeHours, mapQuery } = siteContent.contact;
  const query = mapQuery || institution?.address || "";

  const details = [
    { label: "Address", value: institution?.address, href: undefined },
    {
      label: "Phone",
      value: institution?.phone,
      href: institution?.phone
        ? `tel:${institution.phone.replace(/\s/g, "")}`
        : undefined,
    },
    {
      label: "Email",
      value: institution?.email,
      href: institution?.email ? `mailto:${institution.email}` : undefined,
    },
  ].filter((item) => item.value);

  return (
    <>
      <PageHeader
        title="Contact"
        lead="Call or visit the school office during office hours. We reply to emails within two working days."
      />
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <section aria-labelledby="details" className="space-y-3">
          <h2 id="details" className="text-[15px] font-semibold">
            School office
          </h2>
          {details.length > 0 ? (
            <dl className="divide-y divide-border border-y border-border text-sm">
              {details.map((item) => (
                <div
                  key={item.label}
                  className="grid grid-cols-[88px_minmax(0,1fr)] gap-3 py-2.5"
                >
                  <dt className="text-[12.5px] text-muted-foreground">
                    {item.label}
                  </dt>
                  <dd className="break-words">
                    {item.href ? (
                      <a className={linkClass} href={item.href}>
                        {item.value}
                      </a>
                    ) : (
                      item.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">
              The school has not added its contact details yet.
            </p>
          )}
          {query ? (
            <p>
              <a
                className={`text-sm ${linkClass}`}
                href={mapUrl(query)}
                target="_blank"
                rel="noreferrer"
              >
                Open in map
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </p>
          ) : null}
        </section>

        <section aria-labelledby="hours" className="space-y-3">
          <h2 id="hours" className="text-[15px] font-semibold">
            Office hours
          </h2>
          <table className="w-full text-left text-sm">
            <thead className="sr-only">
              <tr>
                <th scope="col">Days</th>
                <th scope="col">Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border border-y border-border">
              {officeHours.map((row) => (
                <tr key={row.days}>
                  <th scope="row" className="py-2.5 pr-4 font-normal">
                    {row.days}
                  </th>
                  <td className="py-2.5 text-muted-foreground tabular-nums">
                    {row.hours}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
