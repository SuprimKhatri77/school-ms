import type { Metadata } from "next";
import { siteContent } from "@/content/site";
import { PageHeader } from "@/modules/site/components/page-header";

export const metadata: Metadata = { title: "About" };

/** History, the principal's message and the values the school teaches by. */
export default function AboutPage() {
  const { history, principal, values } = siteContent.about;

  return (
    <>
      <PageHeader title="About the school" />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-16">
        <section aria-labelledby="history" className="space-y-3">
          <h2 id="history" className="text-[15px] font-semibold">
            Our history
          </h2>
          {history.map((paragraph) => (
            <p key={paragraph} className="max-w-prose">
              {paragraph}
            </p>
          ))}
        </section>

        <section aria-labelledby="principal">
          <h2 id="principal" className="text-[15px] font-semibold">
            From the principal
          </h2>
          <figure className="mt-3 border-l-2 border-primary pl-4">
            <blockquote className="space-y-3">
              {principal.message.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </blockquote>
            <figcaption className="mt-4 text-sm">
              <span className="font-medium">{principal.name}</span>
              <span className="text-muted-foreground">, {principal.title}</span>
            </figcaption>
          </figure>
        </section>
      </div>

      <section aria-labelledby="values" className="space-y-3">
        <h2 id="values" className="text-[15px] font-semibold">
          What we value
        </h2>
        <ul className="grid divide-y divide-border border-y border-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {values.map((value) => (
            <li
              key={value.title}
              className="space-y-1 py-4 sm:px-4 sm:first:pl-0 lg:py-2"
            >
              <h3 className="text-sm font-semibold">{value.title}</h3>
              <p className="text-sm text-muted-foreground">{value.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
