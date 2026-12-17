import type { Metadata } from "next";
import { siteContent } from "@/content/site";
import { PageHeader } from "@/modules/site/components/page-header";

export const metadata: Metadata = { title: "Academics" };

/** The levels the school teaches and the subjects at each. */
export default function AcademicsPage() {
  const { intro, programmes, subjects } = siteContent.academics;

  return (
    <>
      <PageHeader title="Academics" lead={intro} />

      <section aria-labelledby="levels" className="space-y-3">
        <h2 id="levels" className="text-[15px] font-semibold">
          Levels
        </h2>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead className="bg-tint text-[12.5px] text-muted-foreground">
              <tr>
                <th scope="col" className="w-48 px-4 py-2.5 font-medium">
                  Level
                </th>
                <th scope="col" className="w-44 px-4 py-2.5 font-medium">
                  Grades
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  What is taught
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {programmes.map((programme) => (
                <tr key={programme.level} className="align-top">
                  <th scope="row" className="px-4 py-3 font-medium">
                    {programme.level}
                  </th>
                  <td className="px-4 py-3 tabular-nums">{programme.grades}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {programme.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="subjects" className="space-y-3">
        <h2 id="subjects" className="text-[15px] font-semibold">
          Subjects and streams
        </h2>
        <div className="grid gap-6 md:grid-cols-3 md:gap-0 md:divide-x md:divide-border">
          {subjects.map((group) => (
            <div key={group.group} className="space-y-2 md:px-4 md:first:pl-0">
              <h3 className="text-sm font-semibold">{group.group}</h3>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
