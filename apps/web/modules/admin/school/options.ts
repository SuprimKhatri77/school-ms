import { IANA_ZONE_PATTERN } from "@repo/types";
import type { SelectGroup, SelectOption } from "@/components/form/select-field";

/**
 * Zones that ICU, and so Node and some browsers, still lists under an old
 * name. Each pair is an alias in the IANA database, so either works
 * everywhere; the list shows the name people use today.
 */
const CURRENT_ZONE_NAMES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "America/Godthab": "America/Nuuk",
  "Europe/Kiev": "Europe/Kyiv",
  "Pacific/Enderbury": "Pacific/Kanton",
  "Pacific/Ponape": "Pacific/Pohnpei",
  "Pacific/Truk": "Pacific/Chuuk",
};

/** "UTC+05:45" (or "UTC+00:00") for a zone, at the given moment (offsets change with DST). */
export function utcOffset(timeZone: string, at: Date): string {
  const name = new Intl.DateTimeFormat("en", {
    timeZone,
    timeZoneName: "longOffset",
  })
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName")?.value;
  // "GMT+05:45"; for zero, "GMT" or "GMT+00:00" depending on the ICU build.
  if (!name || name === "GMT") return "UTC+00:00";
  return name.replace("GMT", "UTC");
}

/**
 * The time zones to pick from, by region: "Kathmandu (UTC+05:45)" under
 * Asia. Only names the API takes (IANA_ZONE_PATTERN), plus UTC, plus the
 * one already saved even if this runtime doesn't list it.
 */
export function timeZoneOptions(
  current: string | undefined,
  at: Date = new Date(),
): (SelectOption | SelectGroup)[] {
  const zones = new Set(
    Intl.supportedValuesOf("timeZone").map(
      (zone) => CURRENT_ZONE_NAMES[zone] ?? zone,
    ),
  );
  if (current) zones.add(current);
  zones.delete("UTC");

  const groups = new Map<string, SelectOption[]>();
  for (const zone of [...zones].sort()) {
    if (!IANA_ZONE_PATTERN.test(zone)) continue;
    const [region, ...rest] = zone.split("/");
    const place = rest.join(" / ").replaceAll("_", " ");
    let offset: string;
    try {
      offset = utcOffset(zone, at);
    } catch {
      // A saved zone this runtime doesn't know: still listed, so the form
      // shows what's saved.
      offset = "";
    }
    const options = groups.get(region!) ?? [];
    options.push({
      value: zone,
      label: offset ? `${place} (${offset})` : place,
    });
    groups.set(region!, options);
  }

  return [
    { value: "UTC", label: "UTC (Coordinated Universal Time)" },
    ...[...groups].map(([label, options]) => ({ label, options })),
  ];
}

/**
 * The currencies to pick from: "NPR · Nepalese Rupee". Plus the one already
 * saved, in case this runtime doesn't list it.
 */
export function currencyOptions(current: string | undefined): SelectOption[] {
  const codes = new Set(Intl.supportedValuesOf("currency"));
  if (current) codes.add(current);
  const names = new Intl.DisplayNames("en", { type: "currency" });
  return [...codes].sort().map((code) => {
    const name = names.of(code);
    return {
      value: code,
      label: name && name !== code ? `${code} · ${name}` : code,
    };
  });
}
