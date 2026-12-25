import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Box, CheckCircle2, MessageCircle, ShieldCheck, Shirt } from "lucide-react";
import { HomeBoutiqueInvite } from "@/components/home/HomeBoutiqueInvite";
import { HomeCollections } from "@/components/home/HomeCollections";
import { HomeEditorial } from "@/components/home/HomeEditorial";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeShowcase3D } from "@/components/home/HomeShowcase3D";
import { ProductGrid } from "@/components/product/ProductGrid";
import { MotionReveal, ProductCardSkeleton } from "@/components/ui";
import { SEED_SETTINGS } from "@/data/catalog-seed";
import { ROUTES } from "@/lib/constants";
import {
  getCollections,
  getProducts,
  getStoreSettings,
} from "@/lib/data/repository";

const WEARHOUSE_SERVICES = [
  {
    icon: Shirt,
    title: "Prix fixes ultra-clairs",
    description:
      "Tous les t-shirts à 4 000 FCFA et les pantalons à 7 000 FCFA. Zéro frais caché.",
  },
  {
    icon: Box,
    title: "Vraies pièces en 3D souple",
    description:
      "Faites tourner, bouger et secouer chaque vêtement détouré avant de choisir votre taille.",
  },
  {
    icon: MessageCircle,
    title: "Commande WhatsApp directe",
    description:
      "Un message pré-rempli sur WhatsApp (+229 99 99 91 01) pour vérifier le stock et livrer.",
  },
  {
    icon: ShieldCheck,
    title: "Zéro compte requis",
    description:
      "Naviguez, ajoutez vos coups de cœur au panier et envoyez votre commande en 10 secondes.",
  },
] as const;

async function HomeContent() {
  const [settingsRes, collectionsRes, catalogRes] = await Promise.all([
    getStoreSettings().catch(() => ({
      data: SEED_SETTINGS,
      source: "demo" as const,
    })),
    getCollections(),
    getProducts({ pageSize: 12, sort: "featured" }),
  ]);

  const settings = settingsRes.data;
  const collections = collectionsRes.data;
  const products = catalogRes.data.items;

  return (
    <>
      {/* 1. Hero Wearhouse_229 bleu marine + 4 vrais cutouts flottants */}
      <HomeHero settings={settings} />

      {/* 2. Bandeau prix fixes & disponibilité */}
      <section className="border-b border-[#E2E7EE] bg-white">
        <div className="mv-container flex flex-wrap items-center justify-between gap-4 py-4 font-sans text-[12px] text-[#4B5668]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F1A2B]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#1E408A]" aria-hidden="true" />
              {products.length} pièces réelles disponibles
            </span>
            <span className="hidden h-3.5 w-px bg-[#E2E7EE] sm:inline-block" />
            <span>
              T-shirts : <strong className="font-semibold tabular-nums text-[#0F1A2B]">4 000 FCFA</strong>
            </span>
            <span>
              Pantalons : <strong className="font-semibold tabular-nums text-[#0F1A2B]">7 000 FCFA</strong>
            </span>
          </div>
          <Link
            href={ROUTES.visualisation}
            className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.13em] text-[#1E408A] hover:text-[#0F1A2B]"
          >
            Ouvrir la scène 3D
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 3. Grille complète des 9 vrais habits */}
      {products.length > 0 && (
        <section className="bg-[#F5F7FA] py-20 lg:py-24">
          <div className="mv-container">
            <MotionReveal>
              <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end lg:mb-12">
                <div>
                  <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1E408A]">
                    Drop actuel · Stock réel
                  </p>
                  <h2 className="mt-2 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(1.85rem,3.2vw,2.6rem)] font-bold tracking-[-0.025em] text-[#0F1A2B]">
                    Les {products.length} vraies pièces Wearhouse_229
                  </h2>
                </div>
                <Link
                  href={ROUTES.boutique}
                  className="inline-flex items-center gap-1.5 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#0F1A2B] transition-colors hover:text-[#1E408A]"
                >
                  Filtrer dans la boutique
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                </Link>
              </div>
            </MotionReveal>

            <ProductGrid products={products.slice(0, 9)} columns={3} />
          </div>
        </section>
      )}

      {/* 4. Studio 3D souple interactif */}
      <HomeShowcase3D />

      {/* 5. Catégories & ambiances */}
      <HomeCollections collections={collections} />

      {/* 6. Comment commander simple */}
      <HomeEditorial />

      {/* 7. Engagements */}
      <section className="border-t border-[#E2E7EE] bg-white py-16 lg:py-20">
        <div className="mv-container">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {WEARHOUSE_SERVICES.map((service, idx) => {
              const Icon = service.icon;
              return (
                <MotionReveal key={service.title} delay={0.05 * idx}>
                  <div className="space-y-3 border-t-2 border-[#0F1A2B] pt-5">
                    <Icon
                      className="h-5 w-5 text-[#1E408A]"
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                    <h3 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.15rem] font-semibold leading-tight text-[#0F1A2B]">
                      {service.title}
                    </h3>
                    <p className="font-sans text-[13.5px] leading-relaxed text-[#4B5668]">
                      {service.description}
                    </p>
                  </div>
                </MotionReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Contact direct WhatsApp */}
      <HomeBoutiqueInvite settings={settings} />
    </>
  );
}

function HomeFallback() {
  return (
    <div className="mv-container py-20">
      <div className="grid grid-cols-2 gap-6 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <ProductCardSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeFallback />}>
      <HomeContent />
    </Suspense>
  );
}
