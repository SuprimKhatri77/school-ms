"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Light, dark, or the system's choice, kept in localStorage. The provider
 * writes a small inline script that sets the class before the first paint,
 * so it needs the page's CSP nonce.
 */
export function ThemeProvider({
  nonce,
  children,
}: {
  nonce?: string;
  children: React.ReactNode;
}) {
  return (
    <NextThemesProvider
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
