import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { SEED_SETTINGS } from "@/data/catalog-seed";
import { getStoreSettings } from "@/lib/data/repository";
import {
  buildLocalBusinessJsonLd,
  buildOrganizationJsonLd,
} from "@/lib/seo/jsonld";
import { buildSiteMetadata } from "@/lib/seo/metadata";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

async function loadSafeSettings() {
  try {
    return await getStoreSettings();
  } catch {
    return { data: SEED_SETTINGS, source: "demo" as const };
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const { data: settings } = await loadSafeSettings();
  return buildSiteMetadata(settings);
}

async function StorefrontShellLoader({ children }: { children: ReactNode }) {
  const { data: settings, source } = await loadSafeSettings();
  const organizationJsonLd = buildOrganizationJsonLd(settings);
  const localBusinessJsonLd = buildLocalBusinessJsonLd(settings);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationJsonLd),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(localBusinessJsonLd),
        }}
      />
      <StorefrontShell settings={settings} demoMode={source === "demo"}>
        {children}
      </StorefrontShell>
    </>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${spaceGrotesk.variable} ${inter.variable}`}
    >
      <body className="bg-alabaster font-sans text-obsidian antialiased">
        <Suspense
          fallback={
            <div className="flex min-h-[100dvh] flex-col bg-alabaster text-obsidian">
              <main className="flex-1">{children}</main>
            </div>
          }
        >
          <StorefrontShellLoader>{children}</StorefrontShellLoader>
        </Suspense>
      </body>
    </html>
  );
}
