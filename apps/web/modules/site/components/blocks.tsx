import { ArrowRightIcon } from "@phosphor-icons/react/ssr";
import Image from "next/image";
import Link from "next/link";
import type { Block, IconName, ListItem, Photo } from "@/content/site/types";
import { cn } from "@/lib/utils";
import { SITE_ICONS } from "../icons";
import { ApplyButton } from "./apply-button";
import { CountUp } from "./count-up";
import { FaqTopics } from "./faq-topics";
import { FeeCards } from "./fee-cards";
import { GlowCard } from "./glow-card";
import { SiteFaq } from "./site-faq";
import { TextAction } from "./text-action";

/*
 * The inner pages' blocks, each a port of a Watermelon UI block in the site's
 * stone blue and sand: figures are stats-4, points feature-1, people team-4
 * (team-1 with photos), results stats-1, fees pricing-4, topic FAQs faq-2,
 * photo cards blog-4, a stage feature-2 and the closing action cta-1.
 */

/** Running text stays at a readable width; tables and photos take the column. */
const measure = "max-w-[68ch]";
const h2 = "font-serif text-[26px] leading-tight sm:text-[32px]";
const linkClass =
  "inline-flex items-center gap-1.5 rounded-sm font-medium text-link underline-offset-4 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const focusRing =
  "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const spring = "ease-[cubic-bezier(0.22,1,0.36,1)]";
/** Watermelon's fine diagonal stripe, behind figures. */
const stripe =
  "pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(45deg,rgb(79_102_124/0.07)_0_1px,transparent_1px_9px)]";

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

/** A small raised chip with a stone-blue dot, above a heading. */
export function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex w-fit items-center gap-2 rounded-full bg-background px-3 py-1 text-[13px] text-muted-foreground shadow-(--shadow-raised)">
      <span aria-hidden className="size-1.5 rounded-full bg-primary" />
      {children}
    </span>
  );
}

/** An icon on a small raised white tile. */
export function IconTile({ name }: { name: IconName }) {
  const Icon = SITE_ICONS[name];
  return (
    <span
      aria-hidden
      className="grid size-[38px] shrink-0 place-items-center rounded-xl bg-background text-primary shadow-(--shadow-raised)"
    >
      <Icon className="size-[18px]" />
    </span>
  );
}

function Heading({
  children,
  className,
}: {
  children?: string;
  className?: string;
}) {
  return children ? <h2 className={cn(h2, className)}>{children}</h2> : null;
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

function Intro({ text, className }: { text?: string; className?: string }) {
  return text ? (
    <p className={cn("max-w-[60ch] text-muted-foreground", className)}>
      {text}
    </p>
  ) : null;
}

/** "96%" → "96" and "%"; "17 to 1" → "17" and "to 1"; "3.24" stays whole. */
function splitFigure(value: string): [string, string] {
  const match = value.match(/^([\d.,]+)\s*(.*)$/);
  return match ? [match[1] ?? value, match[2] ?? ""] : [value, ""];
}

/** A figure set large in the serif, its unit small after it. */
function BigFigure({
  value,
  unit,
  className,
}: {
  value: string;
  unit?: string;
  className?: string;
}) {
  const [number, rest] =
    unit === undefined ? splitFigure(value) : [value, unit];
  return (
    <p className={cn("font-serif leading-none tabular-nums", className)}>
      <CountUp value={number} />
      {rest ? (
        <small
          className={cn(
            "font-sans text-[0.42em] text-muted-foreground",
            !rest.startsWith("%") && "ml-1",
          )}
        >
          {rest}
        </small>
      ) : null}
    </p>
  );
}

function Initials({ name, className }: { name: string; className?: string }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#fff,var(--selected)_70%)] font-serif text-primary shadow-(--shadow-raised)",
        className,
      )}
    >
      {letters}
    </span>
  );
}

/** feature-1: a tinted card that rises to white on hover. */
function PointCard({ item }: { item: ListItem }) {
  const body = (
    <>
      {item.icon ? <IconTile name={item.icon} /> : null}
      <h3 className="mt-1.5 flex items-start justify-between gap-3 text-[15.5px] font-semibold">
        {item.title}
        {item.href ? (
          <ArrowRightIcon
            aria-hidden
            className={cn(
              "mt-1 size-4 shrink-0 text-muted-foreground transition-[translate,color] duration-300 group-hover:translate-x-0.5 group-hover:text-link motion-reduce:transition-none",
              spring,
            )}
          />
        ) : null}
      </h3>
      {item.text ? (
        <p className="text-[14.5px] text-muted-foreground">{item.text}</p>
      ) : null}
      {item.meta ? (
        <span className="mt-1.5 w-fit rounded-full bg-background px-2.5 py-0.5 text-[12.5px] text-muted-foreground shadow-(--shadow-raised)">
          {item.meta}
        </span>
      ) : null}
    </>
  );
  const card = cn(
    "group grid h-full content-start gap-2 rounded-[20px] bg-tint p-5 transition-[background-color,box-shadow] duration-300 hover:bg-background hover:shadow-(--shadow-raised) motion-reduce:transition-none",
  );
  return item.href ? (
    <Link href={item.href} className={cn(card, focusRing)}>
      {body}
    </Link>
  ) : (
    <div className={card}>{body}</div>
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
      if (block.style === "steps") return <Steps block={block} />;
      if (block.style === "cards") return <PhotoCards block={block} />;
      return (
        <section className="space-y-6">
          <div className="space-y-3">
            <Heading>{block.heading}</Heading>
            <Intro text={block.intro} />
          </div>
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {block.aside ? (
              <li className="flex flex-col justify-between gap-5 rounded-[20px] bg-tint p-5 sm:col-span-2 lg:col-span-1 lg:col-start-3 lg:row-span-2 lg:row-start-1">
                <div>
                  <IconTile name="report" />
                  <h3 className="mt-3.5 text-[15.5px] font-semibold">
                    {block.aside.title}
                  </h3>
                  <blockquote className="mt-2 font-serif text-[21px] leading-[1.4]">
                    {block.aside.text}
                  </blockquote>
                </div>
                {block.aside.facts ? (
                  <dl className="grid gap-1.5">
                    {block.aside.facts.map((fact) => (
                      <div
                        key={fact.label}
                        className="flex justify-between gap-3 rounded-[10px] bg-background px-3 py-2 text-[13.5px] shadow-(--shadow-raised)"
                      >
                        <dt className="text-muted-foreground">{fact.label}</dt>
                        <dd className="text-right font-semibold">
                          {fact.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </li>
            ) : null}
            {block.items.map((item) => (
              <li key={item.title}>
                <PointCard item={item} />
              </li>
            ))}
          </ul>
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
      return <People block={block} />;

    case "figures":
      return <Figures block={block} />;

    case "results":
      return (
        <section className="grid gap-7">
          <div className="grid justify-items-center gap-2 text-center">
            <Heading>{block.heading}</Heading>
            <Intro text={block.intro} />
          </div>
          <ul className="grid gap-3 md:grid-cols-3">
            {block.items.map((item) => {
              const max = Math.max(...item.years.map((year) => year.value));
              return (
                <li
                  key={`${item.badge}-${item.title}`}
                  className="group relative grid content-start gap-2.5 overflow-hidden rounded-[22px] bg-background p-[22px] shadow-(--shadow-raised)"
                >
                  <span aria-hidden className={stripe} />
                  <span className="relative w-fit rounded-lg bg-selected px-2.5 py-0.5 text-[12px] font-semibold text-primary">
                    {item.badge}
                  </span>
                  <BigFigure
                    value={item.value}
                    unit={item.unit}
                    className="relative mt-1.5 text-[52px]"
                  />
                  <h3 className="relative text-[15px] font-semibold">
                    {item.title}
                  </h3>
                  <p className="relative text-[14px] text-muted-foreground">
                    {item.text}
                  </p>
                  {/* The last few years, to scale from zero; the newest in blue. */}
                  <ol
                    aria-label={`${item.title}, by year`}
                    className="relative mt-1.5 grid h-[76px] items-end gap-1.5"
                    style={{
                      gridTemplateColumns: `repeat(${item.years.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {item.years.map((year, index) => (
                      <li
                        key={year.label}
                        className="grid h-full content-end justify-items-center gap-1 text-[11.5px] text-muted-foreground tabular-nums"
                      >
                        <span
                          aria-hidden
                          style={{ height: `${(year.value / max) * 48}px` }}
                          className={cn(
                            "w-full origin-bottom rounded-t-md rounded-b-[3px] transition-transform duration-600 group-hover:scale-y-105 motion-reduce:transition-none",
                            spring,
                            index === item.years.length - 1
                              ? "bg-primary"
                              : "bg-selected",
                          )}
                        />
                        <span>
                          {year.label}
                          <span className="sr-only">: {year.shown}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                  <p className="relative text-[12.5px] text-muted-foreground tabular-nums">
                    {item.years.map((year) => year.shown).join(" · ")}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      );

    case "fees":
      return (
        <section className="grid gap-6">
          <div className="grid justify-items-center gap-2 text-center">
            {block.eyebrow ? (
              <p className="text-[13px] text-muted-foreground">
                {block.eyebrow}
              </p>
            ) : null}
            <Heading>{block.heading}</Heading>
          </div>
          <FeeCards
            bands={block.bands}
            yearDiscount={block.yearDiscount}
            extras={block.extras}
          />
          {block.note ? (
            <p className="mx-auto max-w-[68ch] text-center text-[14px] text-muted-foreground">
              {block.note}
            </p>
          ) : null}
        </section>
      );

    case "stage":
      return <Stage block={block} />;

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
        <VisitBand
          heading={block.heading}
          text={block.text}
          link={block.link}
        />
      );
  }
}

/**
 * cta-1: a soft stone-blue slab with two ring marks at its corners and one
 * filled button. Closes a page with the one thing to do next.
 */
export function VisitBand({
  heading,
  text,
  link,
}: {
  heading: string;
  text: string;
  link: { href: string; label: string };
}) {
  const ring =
    "pointer-events-none absolute rounded-full border border-primary/16 shadow-[0_0_0_36px_rgb(79_102_124/0.03),0_0_0_37px_rgb(79_102_124/0.12)]";
  return (
    <section className="relative flex flex-wrap items-center justify-between gap-x-8 gap-y-5 overflow-hidden rounded-[26px] bg-[radial-gradient(600px_220px_at_20%_0%,rgb(255_255_255/0.9),transparent),linear-gradient(135deg,#e7ecf1,#dfe6ec)] p-6 shadow-[inset_0_0_0_1px_rgb(79_102_124/0.15)] sm:p-[34px]">
      <span
        aria-hidden
        className={cn(ring, "-top-15 -right-10 size-[150px]")}
      />
      <span
        aria-hidden
        className={cn(ring, "-bottom-[70px] -left-[50px] size-[110px]")}
      />
      <div className="relative max-w-[60ch] space-y-1.5">
        <h2 className="font-serif text-[26px] leading-tight sm:text-[28px]">
          {heading}
        </h2>
        <p className="text-muted-foreground">{text}</p>
      </div>
      <ApplyButton href={link.href} className="relative">
        {link.label}
      </ApplyButton>
    </section>
  );
}

type BlockOf<K extends Block["kind"]> = Extract<Block, { kind: K }>;

/** stats-4: figure cards with a glow, beside a headline when there is one. */
function Figures({ block }: { block: BlockOf<"figures"> }) {
  const split = Boolean(block.text || block.links?.length || block.chip);
  const [first, ...rest] = block.links ?? [];
  const cards = (
    <dl
      className={cn(
        "grid gap-2",
        split ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4",
      )}
    >
      {block.items.map((item, index) => (
        <GlowCard key={item.label} tone={index % 2 ? "hi" : "primary"}>
          {item.icon ? (
            <span className="relative">
              <IconTile name={item.icon} />
            </span>
          ) : null}
          <div className="relative mt-4 flex flex-col-reverse gap-1.5">
            <dt className="text-[15px] font-semibold">{item.label}</dt>
            <dd>
              <BigFigure value={item.value} className="text-[46px]" />
            </dd>
          </div>
          {item.text ? (
            <p className="relative text-[14px] text-muted-foreground">
              {item.text}
            </p>
          ) : null}
        </GlowCard>
      ))}
    </dl>
  );
  if (!split)
    return (
      <section className="space-y-6">
        <Heading>{block.heading}</Heading>
        {cards}
      </section>
    );
  return (
    <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
      <div className="grid gap-[18px]">
        {block.chip ? <Chip>{block.chip}</Chip> : null}
        <Heading className="text-[30px] sm:text-[40px]">
          {block.heading}
        </Heading>
        <Intro text={block.text} className="text-[16.5px]" />
        {first ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <ApplyButton href={first.href}>{first.label}</ApplyButton>
            {rest.map((link) => (
              <TextAction key={link.href} href={link.href}>
                {link.label}
              </TextAction>
            ))}
          </div>
        ) : null}
      </div>
      {cards}
    </section>
  );
}

/** Steps as a timeline: numbered discs on a line, in order. */
function Steps({ block }: { block: BlockOf<"list"> }) {
  return (
    <section className="space-y-6">
      <div className="space-y-3">
        <Heading>{block.heading}</Heading>
        <Intro text={block.intro} />
      </div>
      <ol>
        {block.items.map((item, index) => (
          <li
            key={item.title}
            className="group relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4 pb-7 last:pb-0"
          >
            {index < block.items.length - 1 ? (
              <span
                aria-hidden
                className="absolute top-11 bottom-1 left-5 w-px -translate-x-1/2 bg-border-strong"
              />
            ) : null}
            <span
              aria-hidden
              className={cn(
                "grid size-10 place-items-center rounded-full bg-background font-serif text-[17px] text-primary tabular-nums shadow-(--shadow-raised) transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground motion-reduce:transition-none",
              )}
            >
              {index + 1}
            </span>
            <div className={cn("space-y-1 pt-1.5", measure)}>
              <h3 className="text-[17px] font-semibold">{item.title}</h3>
              {item.text ? (
                <p className="text-muted-foreground">{item.text}</p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** blog-4: photo cards that open a page; the photo zooms slowly on hover. */
function PhotoCards({ block }: { block: BlockOf<"list"> }) {
  return (
    <section className="grid gap-6">
      <div className="grid items-end gap-x-10 gap-y-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Heading>{block.heading}</Heading>
        <Intro text={block.intro} />
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {block.items.map((item) => {
          const body = (
            <>
              {item.photo ? (
                <SitePhoto
                  photo={item.photo}
                  className="aspect-[4/3] rounded-2xl"
                  sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
                />
              ) : null}
              <div className="grid gap-1 px-2.5 pt-3 pb-2.5">
                {item.tag || item.meta ? (
                  <p className="flex justify-between gap-3 text-[12.5px] text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span
                        aria-hidden
                        className="size-1.5 rounded-full bg-primary"
                      />
                      {item.tag}
                    </span>
                    <span>{item.meta}</span>
                  </p>
                ) : null}
                <h3 className="text-[15.5px] font-semibold group-hover:text-link">
                  {item.title}
                </h3>
                {item.text ? (
                  <p className="text-[14px] text-muted-foreground">
                    {item.text}
                  </p>
                ) : null}
              </div>
            </>
          );
          const card = "group block h-full rounded-[20px] bg-tint p-[5px]";
          return (
            <li key={item.title}>
              {item.href ? (
                <Link href={item.href} className={cn(card, focusRing)}>
                  {body}
                </Link>
              ) : (
                <div className={card}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * team-4: round portraits (initials until there are photos) that lift on
 * hover. A person with a photo gets team-1's tall card, the name over it.
 */
function People({ block }: { block: BlockOf<"people"> }) {
  return (
    <section className="grid justify-items-center gap-7 text-center">
      <div className="grid justify-items-center gap-3">
        <Heading>{block.heading}</Heading>
        <Intro text={block.intro} />
      </div>
      <ul className="flex w-full flex-wrap justify-center gap-x-4 gap-y-8">
        {block.people.map((person) => (
          <li
            key={`${person.name}-${person.role}`}
            className="group grid w-[calc(50%-8px)] content-start justify-items-center gap-1 sm:w-[calc((100%-2rem)/3)] sm:max-w-[260px]"
          >
            {person.photo ? (
              <div className="relative w-full overflow-hidden rounded-[20px]">
                <SitePhoto
                  photo={person.photo}
                  className="aspect-[3/4] rounded-[20px]"
                  sizes="200px"
                />
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/55 to-transparent"
                />
                <span className="absolute inset-x-3 bottom-3 text-left text-white">
                  <span className="block text-[14.5px] font-semibold">
                    {person.name}
                  </span>
                  <span className="block text-[13px] text-white/80">
                    {person.role}
                  </span>
                </span>
              </div>
            ) : (
              <Initials
                name={person.name}
                className={cn(
                  "size-24 text-[28px] transition-[translate,scale,box-shadow] duration-350 group-hover:-translate-y-1 group-hover:scale-[1.03] group-hover:shadow-[var(--shadow-raised),0_14px_26px_-12px_rgb(39_49_59/0.35)] motion-reduce:transition-none",
                  spring,
                )}
              />
            )}
            <h3
              className={cn(
                "mt-2 text-[14.5px] font-semibold",
                person.photo && "sr-only",
              )}
            >
              {person.name}
            </h3>
            {person.photo ? null : (
              <p className="text-[13px] leading-snug text-muted-foreground">
                {person.role}
              </p>
            )}
            {person.text ? (
              <p className="mt-1 text-[13.5px] leading-snug text-muted-foreground">
                {person.text}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Where each floating card sits in the tray on wide screens, and how it drifts. */
const TRAY_SLOTS = [
  "lg:top-6 lg:left-[22px] lg:w-[250px] lg:group-hover/tray:-translate-x-1.5 lg:group-hover/tray:-translate-y-1.5",
  "lg:top-[138px] lg:right-5 lg:w-[240px] lg:group-hover/tray:translate-x-2 lg:group-hover/tray:translate-y-1",
  "lg:bottom-[26px] lg:left-12 lg:w-[220px] lg:group-hover/tray:-translate-x-1 lg:group-hover/tray:translate-y-2",
];

/**
 * feature-2: a stage of the school. Text, quick questions that open in
 * place (one at a time) and a link on the left; fact cards floating in an
 * inset tray on the right, drifting apart on hover.
 */
function Stage({ block }: { block: BlockOf<"stage"> }) {
  const group = `stage-${block.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section className="grid items-center gap-10 lg:grid-cols-2 lg:gap-12">
      <div className="grid gap-[18px]">
        <Chip>{block.chip}</Chip>
        <Heading className="text-[30px] sm:text-[38px]">
          {block.heading}
        </Heading>
        <Intro text={block.text} className="text-[16.5px]" />
        <div className="grid gap-2">
          {block.questions.map((item) => (
            <details
              key={item.question}
              name={group}
              className="group/q rounded-[14px] bg-tint px-4"
            >
              <summary
                className={cn(
                  "flex cursor-pointer list-none justify-between gap-3 rounded-sm py-3 text-[15px] font-medium [&::-webkit-details-marker]:hidden",
                  focusRing,
                )}
              >
                {item.question}
                <span
                  aria-hidden
                  className={cn(
                    "text-muted-foreground transition-transform duration-300 group-open/q:rotate-45 motion-reduce:transition-none",
                    spring,
                  )}
                >
                  +
                </span>
              </summary>
              <p className="pb-3.5 text-[14.5px] text-muted-foreground">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
        {block.link ? (
          <div>
            <ApplyButton href={block.link.href}>{block.link.label}</ApplyButton>
          </div>
        ) : null}
      </div>
      <div className="group/tray relative grid gap-3 overflow-hidden rounded-[22px] bg-tint p-3 shadow-[inset_0_0_4px_rgb(0_0_0/0.1)] sm:p-5 lg:block lg:h-[440px] lg:p-0">
        {block.cards.slice(0, 3).map((card, index) => (
          <div
            key={card.label}
            className={cn(
              "grid gap-2 rounded-[14px] bg-white/92 px-4 py-3.5 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_10px_24px_-10px_rgb(39_49_59/0.35)] transition-transform duration-500 motion-reduce:transition-none lg:absolute",
              spring,
              TRAY_SLOTS[index],
            )}
          >
            <p className="text-[12.5px] text-muted-foreground">{card.label}</p>
            {card.value ? (
              <BigFigure
                value={card.value}
                unit={card.unit ? ` ${card.unit}` : undefined}
                className="text-[30px] [&_small]:text-[14px]"
              />
            ) : null}
            {card.share !== undefined ? (
              <span aria-hidden className="flex h-[7px] gap-[3px]">
                <i
                  className="rounded-[4px] bg-primary"
                  style={{ width: `${card.share * 100}%` }}
                />
                <i
                  className="rounded-[4px] bg-selected"
                  style={{ width: `${(1 - card.share) * 100}%` }}
                />
              </span>
            ) : null}
            {card.tags ? (
              <ul className="flex flex-wrap gap-1">
                {card.tags.map((tag) => (
                  <li
                    key={tag}
                    className="rounded-full bg-selected px-2 py-0.5 text-[11.5px] text-primary"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            ) : null}
            {card.note ? (
              <p className="text-[12.5px] text-muted-foreground">{card.note}</p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * An inner page's blocks, spaced evenly. FAQ blocks that follow each other,
 * each with a heading, become one set of topic tabs (faq-2).
 */
export function SiteBlocks({ blocks }: { blocks: Block[] }) {
  const groups: (Block | BlockOf<"faq">[])[] = [];
  for (const block of blocks) {
    const last = groups.at(-1);
    if (block.kind === "faq" && block.heading) {
      if (Array.isArray(last)) last.push(block);
      else groups.push([block]);
    } else groups.push(block);
  }
  return (
    <div className="space-y-16">
      {groups.map((group, index) => (
        <div key={index} className="site-reveal">
          {Array.isArray(group) ? (
            group.length > 1 ? (
              <FaqTopics
                topics={group.map((faq) => ({
                  title: faq.heading ?? "",
                  items: faq.items.map((item) => ({
                    question: item.question,
                    answer: <Paragraphs items={item.answer} />,
                  })),
                }))}
              />
            ) : (
              group[0] && <SiteBlock block={group[0]} />
            )
          ) : (
            <SiteBlock block={group} />
          )}
        </div>
      ))}
    </div>
  );
}
