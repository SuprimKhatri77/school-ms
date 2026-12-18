"use client";

import { Accordion } from "@base-ui/react/accordion";
import { PlusIcon } from "@phosphor-icons/react";

/**
 * Questions that open to their answers, smoothly, several at a time. Closed
 * answers stay in the page (hidden="until-found"), so search engines read
 * them and the browser's find-in-page opens the one that matches.
 */
export function SiteFaq({
  items,
}: {
  items: { question: string; answer: React.ReactNode }[];
}) {
  return (
    <Accordion.Root
      multiple
      hiddenUntilFound
      className="border-y border-border"
    >
      {items.map((item) => (
        <Accordion.Item
          key={item.question}
          className="border-b border-border last:border-b-0"
        >
          <Accordion.Header>
            <Accordion.Trigger className="group flex w-full items-start justify-between gap-6 rounded-sm py-4 text-left text-[17px] font-medium outline-none transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              {item.question}
              <span
                aria-hidden
                className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-border-strong text-muted-foreground transition-[rotate,background-color,color,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:border-primary group-hover:text-primary group-data-panel-open:rotate-45 group-data-panel-open:border-primary group-data-panel-open:bg-primary group-data-panel-open:text-primary-foreground motion-reduce:transition-none"
              >
                <PlusIcon className="size-3.5" />
              </span>
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel className="h-[var(--accordion-panel-height)] overflow-hidden transition-[height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] data-ending-style:h-0 data-ending-style:opacity-0 data-starting-style:h-0 data-starting-style:opacity-0 motion-reduce:transition-none">
            <div className="pr-12 pb-5">{item.answer}</div>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
