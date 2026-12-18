"use client";

import { usePathname } from "next/navigation";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { isSitePath } from "@/modules/site/paths";

/**
 * Light, dark, or the system's choice, kept in localStorage. The provider
 * writes a small inline script that sets the class before the first paint,
 * so it needs the page's CSP nonce. The public website is always light.
 */
export function ThemeProvider({
  nonce,
  children,
}: {
  nonce?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <NextThemesProvider
      forcedTheme={isSitePath(pathname) ? "light" : undefined}
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      nonce={nonce}
    >
      {children}
    </NextThemesProvider>
  );
}
