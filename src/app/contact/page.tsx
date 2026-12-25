import { Suspense } from "react";
import type { Metadata } from "next";
import { ContactPageClient } from "@/components/contact/ContactPageClient";
import { SEED_SETTINGS } from "@/data/catalog-seed";
import { getStoreSettings } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Contact",
  description: "",
  openGraph: {
    title: "Wearhouse_229",
    description: "",
    type: "website",
    locale: "fr_BJ",
    images: [
      {
        url: "/images/wearhouse-og-logo.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "Wearhouse_229",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Wearhouse_229",
    description: "",
    images: ["/images/wearhouse-og-logo.png"],
  },
};

async function ContactLoader() {
  const { data: settings } = await getStoreSettings().catch(() => ({
    data: SEED_SETTINGS,
    source: "demo" as const,
  }));

  return <ContactPageClient settings={settings} />;
}

export default function ContactPage() {
  return (
    <Suspense
      fallback={
        <div className="mv-container py-20">
          <div className="h-10 w-64 mv-skeleton" />
        </div>
      }
    >
      <ContactLoader />
    </Suspense>
  );
}
