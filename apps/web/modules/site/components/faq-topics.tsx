"use client";

import { Tabs } from "@base-ui/react/tabs";
import { SiteFaq } from "./site-faq";
import { segIndicator, segList, segTab } from "./seg-tabs";

/**
 * Watermelon's faq-2: topic tabs over the questions. The pill slides to the
 * chosen topic and its questions rise in. Every topic stays in the page, so
 * find-in-page and search engines still see all the answers.
 */
export function FaqTopics({
  topics,
}: {
  topics: {
    title: string;
    items: { question: string; answer: React.ReactNode }[];
  }[];
}) {
  return (
    <Tabs.Root
      defaultValue={0}
      className="mx-auto grid w-full max-w-[760px] justify-items-center gap-6"
    >
      <Tabs.List aria-label="Topics" className={segList}>
        {topics.map((topic, index) => (
          <Tabs.Tab key={topic.title} value={index} className={segTab}>
            {topic.title}
          </Tabs.Tab>
        ))}
        <Tabs.Indicator className={segIndicator} />
      </Tabs.List>
      {topics.map((topic, index) => (
        <Tabs.Panel
          key={topic.title}
          value={index}
          keepMounted
          className="site-swap w-full outline-none data-hidden:hidden"
        >
          <h3 className="sr-only">{topic.title}</h3>
          <SiteFaq items={topic.items} />
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
