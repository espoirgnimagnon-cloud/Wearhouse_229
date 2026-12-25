import { Suspense } from "react";
import type { Metadata } from "next";
import { ContactPageClient } from "@/components/contact/ContactPageClient";
import { SEED_SETTINGS } from "@/data/catalog-seed";
import { getStoreSettings } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Contact — WhatsApp (+229 99 99 91 01)",
  description:
    "Contactez directement Wearhouse_229 (Cotonou, Bénin) sur WhatsApp au +229 99 99 91 01 pour vérifier une taille, un stock ou organiser une livraison.",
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
