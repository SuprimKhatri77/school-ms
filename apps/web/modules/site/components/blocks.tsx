import { ArrowRightIcon } from "@phosphor-icons/react/ssr";
import Image from "next/image";
import Link from "next/link";
import type { Block, Photo } from "@/content/site/types";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";
import { SiteFaq } from "./site-faq";

/** Running text stays at a readable width; tables and photos take the column. */
const measure = "max-w-[68ch]";
const h2 = "font-serif text-[26px] leading-tight sm:text-[30px]";
const linkClass =
  "inline-flex items-center gap-1.5 rounded-sm font-medium text-link underline-offset-4 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** A photo filling its box, cropped to the box's ratio. */
export function SitePhoto({
  photo,
  className,
  sizes,
  priority,
}: {
  photo: Photo;
  className?: string;
  sizes: string;
  priority?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[var(--site-notch)] bg-tint",
        className,
      )}
    >
      <Image
        src={photo.src}
        alt={photo.alt}
        fill
        sizes={sizes}
        priority={priority}
        className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] motion-reduce:transition-none"
        style={photo.position ? { objectPosition: photo.position } : undefined}
      />
    </div>
  );
}

/** A link with an arrow that moves a little on hover. */
export function ArrowLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("group", linkClass, className)}>
      {children}
      <ArrowRightIcon
        aria-hidden
        className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
      />
    </Link>
  );
}

function Heading({ children }: { children?: string }) {
  return children ? <h2 className={h2}>{children}</h2> : null;
}

function Paragraphs({ items }: { items: string[] }) {
  return (
    <div className={cn("space-y-4", measure)}>
      {items.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </div>
  );
}

function Initials({ name }: { name: string }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className="flex size-14 shrink-0 items-center justify-center rounded-full bg-selected font-serif text-lg text-primary"
    >
      {letters}
    </span>
  );
}

/** One block of an inner page. */
export function SiteBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case "prose":
      return (
        <section className="space-y-5">
          <Heading>{block.heading}</Heading>
          <Paragraphs items={block.paragraphs} />
        </section>
      );

    case "statement":
      return (
        <section className="grid gap-4 border-t border-border pt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:gap-10">
          <h2 className="text-[15px] font-semibold">{block.label}</h2>
          <div className="space-y-5">
            <p className="max-w-[40ch] font-serif text-[24px] leading-snug sm:text-[28px]">
              {block.text}
            </p>
            {block.paragraphs ? <Paragraphs items={block.paragraphs} /> : null}
            {block.link ? (
              <ArrowLink href={block.link.href}>{block.link.label}</ArrowLink>
            ) : null}
          </div>
        </section>
      );

    case "photo":
      return (
        <figure className="space-y-2">
          <SitePhoto
            photo={block.photo}
            className="aspect-[16/9]"
            sizes="(min-width: 1024px) 70vw, 100vw"
          />
          {block.caption ? (
            <figcaption className="text-[13.5px] text-muted-foreground">
              {block.caption}
            </figcaption>
          ) : null}
        </figure>
      );

    case "list":
      return (
        <section className="space-y-5">
          <Heading>{block.heading}</Heading>
          {block.intro ? <Paragraphs items={[block.intro]} /> : null}
          {block.style === "steps" ? (
            <ol className="divide-y divide-border border-y border-border">
              {block.items.map((item, index) => (
                <li
                  key={item.title}
                  className="grid grid-cols-[3rem_minmax(0,1fr)] gap-4 py-5"
                >
                  <span className="font-serif text-[28px] leading-none text-primary tabular-nums">
                    {index + 1}
                  </span>
                  <div className={cn("space-y-1", measure)}>
                    <h3 className="text-[17px] font-semibold">{item.title}</h3>
                    {item.text ? (
                      <p className="text-muted-foreground">{item.text}</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <ul className="grid gap-x-10 sm:grid-cols-2">
              {block.items.map((item) => (
                <li
                  key={item.title}
                  className="space-y-1 border-t border-border py-5"
                >
                  <h3 className="text-[17px] font-semibold">{item.title}</h3>
                  {item.text ? (
                    <p className="text-muted-foreground">{item.text}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      );

    case "bullets":
      return (
        <section className="space-y-5">
          <Heading>{block.heading}</Heading>
          {block.intro ? <Paragraphs items={[block.intro]} /> : null}
          <ul
            className={cn(
              "divide-y divide-border border-y border-border",
              measure,
            )}
          >
            {block.items.map((item) => (
              <li key={item} className="flex gap-3 py-3">
                <span
                  aria-hidden
                  className="mt-[0.7em] size-1.5 shrink-0 rounded-full bg-primary"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      );

    case "table":
      return (
        <section className="space-y-5">
          <Heading>{block.heading}</Heading>
          {block.intro ? <Paragraphs items={[block.intro]} /> : null}
          <div className="table-frame overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-border-strong bg-tint">
                  {block.columns.map((column, index) => (
                    <th
                      key={column}
                      scope="col"
                      className={cn(
                        "px-4 py-2.5 text-[13.5px] font-medium text-muted-foreground",
                        block.numeric?.includes(index) && "text-right",
                      )}
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row) => (
                  <tr
                    key={row.join("|")}
                    className="border-b border-border last:border-b-0"
                  >
                    {row.map((cell, index) =>
                      index === 0 ? (
                        <th
                          key={index}
                          scope="row"
                          className="px-4 py-3 align-top font-medium"
                        >
                          {cell}
                        </th>
                      ) : (
                        <td
                          key={index}
                          className={cn(
                            "px-4 py-3 align-top",
                            block.numeric?.includes(index) &&
                              "text-right tabular-nums",
                          )}
                        >
                          {cell}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {block.note ? (
            <p className={cn("text-[14px] text-muted-foreground", measure)}>
              {block.note}
            </p>
          ) : null}
        </section>
      );

    case "faq": {
      const faq = (
        <SiteFaq
          items={block.items.map((item) => ({
            question: item.question,
            answer: <Paragraphs items={item.answer} />,
          }))}
        />
      );
      // With a heading, the heading stays beside the questions on wide screens.
      return block.heading ? (
        <section className="grid gap-8 lg:grid-cols-12 lg:gap-16">
          <div className="lg:sticky lg:top-[calc(var(--site-header-height)+24px)] lg:col-span-4 lg:self-start">
            <Heading>{block.heading}</Heading>
          </div>
          <div className="lg:col-span-8">{faq}</div>
        </section>
      ) : (
        <section className="space-y-5">{faq}</section>
      );
    }

    case "people":
      return (
        <section className="space-y-5">
          <Heading>{block.heading}</Heading>
          {block.intro ? <Paragraphs items={[block.intro]} /> : null}
          <ul className="grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3">
            {block.people.map((person) => (
              <li
                key={`${person.name}-${person.role}`}
                className="flex gap-4 border-t border-border py-5"
              >
                {person.photo ? (
                  <SitePhoto
                    photo={person.photo}
                    className="size-14 shrink-0 rounded-full"
                    sizes="56px"
                  />
                ) : (
                  <Initials name={person.name} />
                )}
                <div className="min-w-0 space-y-0.5">
                  <h3 className="font-serif text-[19px] leading-snug">
                    {person.name}
                  </h3>
                  <p className="text-[14px] text-muted-foreground">
                    {person.role}
                  </p>
                  {person.text ? (
                    <p className="pt-1 text-[15px]">{person.text}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      );

    case "figures":
      return (
        <section className="space-y-6">
          <Heading>{block.heading}</Heading>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {block.items.map((item) => (
              <div
                key={item.label}
                className="relative flex flex-col-reverse gap-3 overflow-hidden rounded-[22px] bg-background p-6 shadow-(--shadow-raised) transition-[translate,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-raised),0_12px_28px_-12px_rgb(39_49_59/0.3)] motion-reduce:transition-none"
              >
                {/* Fine diagonal pin-stripe behind the figure. */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(135deg,var(--tint)_0_1px,transparent_1px_8px)] opacity-60"
                />
                <dt className="relative max-w-[32ch] text-[15px] text-muted-foreground">
                  {item.label}
                </dt>
                <dd className="relative font-serif text-[44px] leading-none tabular-nums">
                  <CountUp value={item.value} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      );

    case "quote":
      return (
        <figure className="space-y-5 border-t border-border pt-6">
          <blockquote className="max-w-[46ch] space-y-4 font-serif text-[22px] leading-snug sm:text-[26px]">
            {block.text.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </blockquote>
          <figcaption className="flex items-center gap-3">
            {block.photo ? (
              <SitePhoto
                photo={block.photo}
                className="size-12 rounded-full"
                sizes="48px"
              />
            ) : null}
            <span>
              <span className="block font-semibold">{block.name}</span>
              <span className="block text-[14px] text-muted-foreground">
                {block.role}
              </span>
            </span>
          </figcaption>
        </figure>
      );

    case "gallery":
      return (
        <section className="space-y-5">
          <Heading>{block.heading}</Heading>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
            {block.photos.map((photo) => (
              <SitePhoto
                key={photo.src}
                photo={photo}
                className="aspect-[4/3]"
                sizes="(min-width: 1024px) 25vw, 50vw"
              />
            ))}
          </div>
        </section>
      );

    case "action":
      return (
        <section className="grid gap-4 bg-tint p-6 sm:p-8 md:grid-cols-[minmax(0,2fr)_auto] md:items-end md:gap-10">
          <div className="space-y-2">
            <h2 className={h2}>{block.heading}</h2>
            <p className={cn("text-muted-foreground", measure)}>{block.text}</p>
          </div>
          <ArrowLink href={block.link.href} className="text-[16px]">
            {block.link.label}
          </ArrowLink>
        </section>
      );
  }
}

/** An inner page's blocks, spaced evenly. */
export function SiteBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-16">
      {blocks.map((block, index) => (
        <div key={index} className="site-reveal">
          <SiteBlock block={block} />
        </div>
      ))}
    </div>
  );
}
