import { cache } from "react";
import { getPublicInstitution } from "@/lib/institution";
import {
  DEFAULT_DATE_SETTINGS,
  type DateSettings,
  toDateSettings,
} from "./dates";

/**
 * The institution's calendar and time zone, read once per request. Until the
 * institution is set up, or when the API can't be reached, the defaults
 * (Bikram Sambat, Asia/Kathmandu) apply.
 */
export const getDateSettings = cache(async (): Promise<DateSettings> => {
  const institution = await getPublicInstitution();
  return institution ? toDateSettings(institution) : DEFAULT_DATE_SETTINGS;
});
