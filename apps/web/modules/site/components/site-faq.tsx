"use client";

import { Accordion } from "@base-ui/react/accordion";
import { PlusIcon } from "@phosphor-icons/react";

/**
 * Questions that open to their answers, smoothly, several at a time, each
 * on a raised card (Watermelon faq-2). Closed
 * answers stay in the page (hidden="until-found"), so search engines read
 * them and the browser's find-in-page opens the one that matches.
 */
export function SiteFaq({
  items,
}: {
  items: { question: string; answer: React.ReactNode }[];
}) {
  return (
    <Accordion.Root multiple hiddenUntilFound className="grid gap-2">
      {items.map((item) => (
        <Accordion.Item
          key={item.question}
          className="rounded-[14px] bg-background px-4 shadow-(--shadow-raised) transition-shadow duration-300 hover:shadow-[var(--shadow-raised),0_8px_20px_-12px_rgb(39_49_59/0.3)] motion-reduce:transition-none"
        >
          <Accordion.Header>
            <Accordion.Trigger className="group flex w-full items-start justify-between gap-6 rounded-sm py-3.5 text-left text-[16px] font-medium outline-none transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              {item.question}
              <span
                aria-hidden
                className="raised mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-[rotate,background-color,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:text-primary group-data-panel-open:rotate-45 group-data-panel-open:bg-primary group-data-panel-open:text-primary-foreground motion-reduce:transition-none"
              >
                <PlusIcon className="size-3.5" />
              </span>
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel className="h-[var(--accordion-panel-height)] overflow-hidden transition-[height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] data-ending-style:h-0 data-ending-style:opacity-0 data-starting-style:h-0 data-starting-style:opacity-0 motion-reduce:transition-none">
            <div className="pr-10 pb-4 text-[15px] text-muted-foreground">
              {item.answer}
            </div>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
