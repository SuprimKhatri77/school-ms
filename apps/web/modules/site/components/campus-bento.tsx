import { BusIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { SCHOOL } from "@/content/site/school";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";

const cell =
  "group site-reveal relative flex min-h-[220px] flex-col overflow-hidden rounded-[var(--site-notch)] p-6 outline-none transition-[translate,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-20px_rgb(39_49_59/0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0";
const figure =
  "font-serif text-[44px] leading-none tracking-[-0.02em] tabular-nums";
const unit = "mt-2 text-[15px] font-medium";
const text = "mt-1 max-w-[34ch] text-[14px]";
/** Every cell opens the facilities page. */
const HREF = "/about/facilities";

/** Spine heights for the library shelf, as a share of the shelf. */
const SPINES = [
  [78, 18],
  [90, 22],
  [70, 14],
  [96, 26],
  [84, 16],
  [64, 20],
  [88, 24],
  [74, 14],
  [92, 20],
  [68, 18],
  [86, 28],
  [80, 16],
  [62, 22],
  [94, 18],
  [76, 24],
  [88, 14],
  [70, 20],
  [98, 22],
  [66, 16],
  [82, 26],
  [90, 18],
  [72, 20],
  [86, 16],
  [78, 24],
] as const;
/** Spine colours, from the site's stone and sand. */
const SPINE_TONES = [
  "bg-[#e9edf1]",
  "bg-[#8fa3b6]",
  "bg-hi",
  "bg-[#bcc5cf]",
  "bg-[#5f7890]",
  "bg-[#e6d3bd]",
  "bg-[#a9b8c6]",
];

/**
 * The campus as a bento: the library large, the labs, the hall, the
 * computers, the grounds and the buses around it. Each cell is drawn
 * rather than photographed (the photos are used elsewhere on the page) and
 * its drawing moves on hover: books lift, seats fill, the ball rolls, the
 * bus drives its route.
 */
export function CampusBento() {
  const { library, labs, hall, computers, grounds, buses } = SCHOOL.campus;

  return (
    <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-[220px_220px_200px]">
      {/* Library: large, on the deep ground, with a shelf of books. */}
      <Link
        href={HREF}
        className={cn(
          cell,
          "bg-deep text-deep-foreground sm:col-span-2 lg:row-span-2",
        )}
      >
        <p className={cn(figure, "text-[64px] sm:text-[76px]")}>
          <CountUp value={library.figure} />
        </p>
        <p className={unit}>{library.unit}</p>
        <p className={cn(text, "text-deep-muted")}>{library.text}</p>
        <div
          aria-hidden
          className="mt-auto flex h-44 items-end gap-[3px] overflow-hidden border-b-[7px] border-[#3a4652] pt-8"
        >
          {SPINES.map(([height, width], index) => (
            <span
              key={index}
              style={{
                height: `${height}%`,
                width,
                transitionDelay: `${index * 18}ms`,
              }}
              className={cn(
                "relative shrink-0 rounded-t-[2px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 group-focus-visible:-translate-y-2 motion-reduce:transition-none",
                // Two bands near the top, like the print on a spine.
                "before:absolute before:inset-x-0 before:top-[14%] before:h-[3px] before:bg-black/15 after:absolute after:inset-x-0 after:top-[22%] after:h-px after:bg-black/15",
                SPINE_TONES[(index * 5) % SPINE_TONES.length],
                index === 11 &&
                  "origin-bottom-right -rotate-[7deg] group-hover:-rotate-[12deg]",
              )}
            />
          ))}
        </div>
      </Link>

      {/* Labs: three subjects light up in turn. */}
      <Link href={HREF} className={cn(cell, "bg-background")}>
        <p className={figure}>
          <CountUp value={labs.figure} />
        </p>
        <p className={unit}>{labs.unit}</p>
        <p className={cn(text, "text-muted-foreground")}>{labs.text}</p>
        <ul aria-hidden className="mt-auto flex flex-wrap gap-1.5 pt-4">
          {labs.subjects.map((subject, index) => (
            <li
              key={subject}
              style={{ transitionDelay: `${index * 90}ms` }}
              className="rounded-full border border-border-strong px-2.5 py-0.5 text-[13px] text-muted-foreground transition-colors duration-300 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:border-primary group-focus-visible:bg-primary group-focus-visible:text-primary-foreground motion-reduce:transition-none"
            >
              {subject}
            </li>
          ))}
        </ul>
      </Link>

      {/* Grounds: a pitch drawn in lines, tall, on the primary ground. */}
      <Link
        href={HREF}
        className={cn(cell, "bg-primary text-primary-foreground lg:row-span-2")}
      >
        <p className="font-serif text-[26px] leading-tight">{grounds.title}</p>
        <p className={cn(text, "text-white/80")}>{grounds.text}</p>
        <svg
          aria-hidden
          viewBox="0 0 120 170"
          className="mx-auto mt-auto w-full max-w-[150px] pt-6 sm:max-w-[200px] text-white/45"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <rect x="4" y="4" width="112" height="162" rx="3" />
          <path d="M4 85h112" />
          <circle cx="60" cy="85" r="16" />
          <rect x="32" y="4" width="56" height="24" />
          <rect x="32" y="142" width="56" height="24" />
          <circle
            cx="60"
            cy="85"
            r="4"
            fill="#fff"
            stroke="none"
            className="transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[22px] group-hover:-translate-y-[58px] group-focus-visible:translate-x-[22px] group-focus-visible:-translate-y-[58px] motion-reduce:transition-none"
          />
        </svg>
      </Link>

      {/* Hall: a block of seats that fills in a wave. */}
      <Link href={HREF} className={cn(cell, "bg-background")}>
        <p className={figure}>
          <CountUp value={hall.figure} />
        </p>
        <p className={unit}>{hall.unit}</p>
        <div
          aria-hidden
          className="mt-auto grid grid-cols-[repeat(12,minmax(0,1fr))] gap-1 pt-4"
        >
          {Array.from({ length: 48 }, (_, index) => (
            <span
              key={index}
              style={{
                transitionDelay: `${((index % 12) + Math.floor(index / 12)) * 22}ms`,
              }}
              className="aspect-square rounded-[2px] bg-border transition-colors duration-200 group-hover:bg-primary group-focus-visible:bg-primary motion-reduce:transition-none"
            />
          ))}
        </div>
      </Link>

      {/* Buses: the route, with the bus driving it on hover. */}
      <Link
        href={HREF}
        className={cn(cell, "bg-background sm:col-span-2 lg:col-span-3")}
      >
        <div className="flex flex-wrap items-baseline gap-x-3">
          <p className={figure}>
            <CountUp value={buses.figure} />
          </p>
          <p className="text-[15px] font-medium">{buses.unit}</p>
        </div>
        <p className={cn(text, "max-w-[60ch] text-muted-foreground")}>
          {buses.text}
        </p>
        <div aria-hidden className="relative mt-auto pt-10 pb-7">
          <div className="relative h-0.5 rounded-full bg-[repeating-linear-gradient(90deg,var(--border-strong)_0_8px,transparent_8px_14px)]">
            {buses.stops.map((stop, index) => (
              <span
                key={stop}
                style={{ left: `${(index / buses.stops.length) * 100}%` }}
                className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full border-2 border-border-strong bg-background"
              >
                <span
                  className={cn(
                    "absolute top-5 hidden text-[12px] whitespace-nowrap text-muted-foreground md:block",
                    index === 0 ? "left-0" : "left-1/2 -translate-x-1/2",
                  )}
                >
                  {stop}
                </span>
              </span>
            ))}
            <span className="absolute top-1/2 right-0 size-3.5 -translate-y-1/2 rotate-45 rounded-[3px] bg-hi" />
            <span className="absolute top-[18px] right-0 hidden text-[12px] font-medium md:block">
              School
            </span>
            <span className="absolute top-1/2 left-0 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm transition-[left] duration-[2200ms] ease-[cubic-bezier(0.65,0,0.35,1)] group-hover:left-[calc(100%-2.75rem)] group-focus-visible:left-[calc(100%-2.75rem)] motion-reduce:transition-none">
              <BusIcon weight="fill" className="size-4" />
            </span>
          </div>
        </div>
      </Link>

      {/* Computers: sand ground, with a caret that blinks on hover. */}
      <Link href={HREF} className={cn(cell, "bg-hi-bg text-hi-fg")}>
        <p className={cn(figure, "flex items-end gap-1")}>
          <CountUp value={computers.figure} />
          <span
            aria-hidden
            className="mb-1 h-9 w-[3px] bg-current opacity-0 group-hover:animate-[site-caret_1s_steps(1)_infinite] group-hover:opacity-100 motion-reduce:group-hover:animate-none group-focus-visible:opacity-100"
          />
        </p>
        <p className={unit}>{computers.unit}</p>
        <p className={cn(text, "text-hi-fg/80")}>{computers.text}</p>
      </Link>
    </div>
  );
}
