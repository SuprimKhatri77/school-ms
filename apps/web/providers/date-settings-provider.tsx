"use client";

import { createContext, useContext } from "react";
import { DEFAULT_DATE_SETTINGS, type DateSettings } from "@/lib/dates/dates";

const DateSettingsContext = createContext<DateSettings>(DEFAULT_DATE_SETTINGS);

/** Gives client components the institution's calendar and time zone. */
export function DateSettingsProvider({
  settings,
  children,
}: {
  settings: DateSettings;
  children: React.ReactNode;
}) {
  return (
    <DateSettingsContext.Provider value={settings}>
      {children}
    </DateSettingsContext.Provider>
  );
}

export function useDateSettings(): DateSettings {
  return useContext(DateSettingsContext);
}
