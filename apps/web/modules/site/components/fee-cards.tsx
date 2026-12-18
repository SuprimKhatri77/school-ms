"use client";

import { Tabs } from "@base-ui/react/tabs";
import { CheckCircleIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { segIndicator, segList, segTab } from "./seg-tabs";

const money = (amount: number) =>
  Math.round(amount).toLocaleString("en-IN", { maximumFractionDigits: 0 });

function Amount({ value }: { value: number }) {
  return (
    <p className="mt-2.5 font-serif text-[40px] leading-[1.1] tabular-nums">
      <span className="mr-1 align-[18px] font-sans text-[14px] font-medium text-muted-foreground">
        NPR
      </span>
      {money(value)}
    </p>
  );
}

/**
 * Watermelon's pricing-4 for school fees: tabs pick the grade band, and three
 * cards show paying monthly, each quarter, or the whole year with its
 * discount (highlighted, with what it saves). The other charges sit in a
 * grid underneath.
 */
export function FeeCards({
  bands,
  yearDiscount,
  extras,
}: {
  bands: { label: string; monthly: number }[];
  yearDiscount: number;
  extras: { title: string; text: string }[];
}) {
  const percent = Math.round(yearDiscount * 100);
  return (
    <div className="grid justify-items-center gap-7">
      <Tabs.Root
        defaultValue={0}
        className="grid w-full justify-items-center gap-7"
      >
        <Tabs.List aria-label="Grades" className={segList}>
          {bands.map((band, index) => (
            <Tabs.Tab key={band.label} value={index} className={segTab}>
              {band.label}
            </Tabs.Tab>
          ))}
          <Tabs.Indicator className={segIndicator} />
        </Tabs.List>
        {bands.map((band, index) => {
          const year = band.monthly * 12 * (1 - yearDiscount);
          const saves = band.monthly * 12 - year;
          return (
            <Tabs.Panel
              key={band.label}
              value={index}
              className="w-full max-w-[900px] outline-none"
            >
              <h3 className="sr-only">Tuition for {band.label}</h3>
              <ul className="site-swap grid gap-3.5 text-left md:grid-cols-3">
                <FeeCard title="Monthly">
                  <Amount value={band.monthly} />
                  <p className="text-[14px] text-muted-foreground">
                    each month, 12 months
                  </p>
                  <FeeNote>
                    Pay at the accounts office or by bank deposit.
                  </FeeNote>
                </FeeCard>
                <FeeCard title="Each quarter">
                  <Amount value={band.monthly * 3} />
                  <p className="text-[14px] text-muted-foreground">
                    every three months
                  </p>
                  <FeeNote>
                    Tell the accounts office you prefer quarterly.
                  </FeeNote>
                </FeeCard>
                <FeeCard title="Full year" badge={`${percent}% off`} highlight>
                  <Amount value={year} />
                  <p className="text-[14px] text-muted-foreground">
                    paid in Baisakh
                  </p>
                  <FeeNote>Saves NPR {money(saves)} on the year.</FeeNote>
                </FeeCard>
              </ul>
            </Tabs.Panel>
          );
        })}
      </Tabs.Root>
      <ul className="grid w-full max-w-[900px] gap-x-7 gap-y-4 text-left sm:grid-cols-2 lg:grid-cols-3">
        {extras.map((extra) => (
          <li
            key={extra.title}
            className="flex gap-2.5 text-[14px] text-muted-foreground"
          >
            <CheckCircleIcon
              aria-hidden
              weight="duotone"
              className="mt-0.5 size-[18px] shrink-0 text-primary"
            />
            <span>
              <b className="font-semibold text-foreground">{extra.title}</b>{" "}
              {extra.text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FeeCard({
  title,
  badge,
  highlight,
  children,
}: {
  title: string;
  badge?: string;
  highlight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li
      className={cn(
        "rounded-[22px] p-[5px]",
        highlight
          ? "bg-selected shadow-[inset_0_0_0_1.5px_rgb(79_102_124/0.45)]"
          : "bg-tint",
      )}
    >
      <div className="grid h-full content-start gap-1.5 rounded-[18px] bg-background p-5 shadow-[0_0_0_1px_rgb(0_0_0/0.05)]">
        <h4 className="flex items-center justify-between gap-2 text-[15px] font-semibold">
          {title}
          {badge ? (
            <span className="rounded-full bg-background px-2 py-0.5 text-[11.5px] font-semibold text-primary shadow-(--shadow-raised)">
              {badge}
            </span>
          ) : null}
        </h4>
        {children}
      </div>
    </li>
  );
}

function FeeNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-2 border-t border-dashed border-border-strong pt-2.5 text-[13px] text-muted-foreground">
      {children}
    </p>
  );
}
