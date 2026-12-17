import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "bikram-sambat-react/styles.css";
import "./globals.css";
import { ReactQueryProvider } from "@/providers/react-query-provider";
import { cn } from "@/lib/utils";
import { fontVariables } from "@/lib/fonts";
import { getCurrentUser } from "@/lib/auth/current-user";
import { AuthStoreSync } from "@/providers/auth-store-sync";
import { Toaster } from "@/components/ui/sonner";
import { getDateSettings } from "@/lib/dates/settings";
import { DateSettingsProvider } from "@/providers/date-settings-provider";
import { ThemeProvider } from "@/providers/theme-provider";

export const metadata: Metadata = {
  title: { default: "School MS", template: "%s | School MS" },
  description:
    "Turborepo starter with a Go/Gin API, Next.js frontend, and a typed OpenAPI client.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9f7f3" },
    { media: "(prefers-color-scheme: dark)", color: "#0f141f" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [user, dateSettings, nonce] = await Promise.all([
    getCurrentUser(),
    getDateSettings(),
    headers().then((h) => h.get("x-nonce") ?? undefined),
  ]);
  return (
    // next-themes sets the theme class before React hydrates.
    <html
      lang="en"
      className={cn("h-full antialiased", fontVariables)}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider nonce={nonce}>
          <ReactQueryProvider>
            <DateSettingsProvider settings={dateSettings}>
              <AuthStoreSync user={user} />
              {children}
              <Toaster richColors closeButton />
            </DateSettingsProvider>
          </ReactQueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
