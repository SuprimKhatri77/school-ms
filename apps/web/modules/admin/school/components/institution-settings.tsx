import { getApiV1AdminInstitution } from "@repo/api-client/server";
import type { Institution } from "@repo/types";
import {
  Skeleton,
  SkeletonText,
  LoadingRegion,
} from "@/components/ui/skeleton";
import { createServerApiClient } from "@/lib/api/server-client";
import { apiDataOrNull } from "@/lib/api/server-data";
import { formatDate, todayIso } from "@/lib/dates/dates";
import { getDateSettings } from "@/lib/dates/settings";
import { currencyOptions, timeZoneOptions } from "../options";
import { InstitutionForm } from "./institution-form";

/** The school's settings form, filled in with what's saved. */
export async function InstitutionSettings() {
  const client = await createServerApiClient();
  const [institution, dates] = await Promise.all([
    apiDataOrNull(getApiV1AdminInstitution({ client, cache: "no-store" })),
    getDateSettings(),
  ]);
  const saved = institution as Institution | null;
  const today = todayIso(dates.timeZone);

  return (
    <InstitutionForm
      institution={saved}
      timeZones={timeZoneOptions(saved?.timezone)}
      currencies={currencyOptions(saved?.currency)}
      today={{
        bs: formatDate(today, "bs", "medium"),
        ad: formatDate(today, "ad", "medium"),
      }}
    />
  );
}

export function InstitutionSettingsSkeleton() {
  return (
    <LoadingRegion label="the school's settings">
      <div className="border border-border bg-card">
        {[3, 4, 3].map((fields, section) => (
          <div
            key={section}
            className="grid gap-x-10 gap-y-5 border-b border-border px-5 py-6 sm:px-6 lg:grid-cols-[16rem_1fr]"
          >
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <SkeletonText className="w-52" />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {Array.from({ length: fields }, (_, index) => (
                <div key={index} className="space-y-2">
                  <SkeletonText className="h-3 w-20" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="flex justify-end px-5 py-4 sm:px-6">
          <Skeleton className="h-9 w-32" />
        </div>
      </div>
    </LoadingRegion>
  );
}
