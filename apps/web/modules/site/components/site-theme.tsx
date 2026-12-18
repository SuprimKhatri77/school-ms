"use client";

import { useEffect } from "react";

/**
 * Puts the site's palette and serif font on <body> while a public page is
 * open, so menus and dialogs (rendered at the end of <body>) use them too.
 * `fontClass` is the serif's next/font variable class.
 */
export function SiteTheme({ fontClass }: { fontClass: string }) {
  useEffect(() => {
    const classes = ["site-theme", fontClass];
    document.body.classList.add(...classes);
    return () => document.body.classList.remove(...classes);
  }, [fontClass]);
  return null;
}
