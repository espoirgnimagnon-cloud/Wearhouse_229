import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MotionReveal } from "@/components/ui";
import { ROUTES } from "@/lib/constants";
import type { Collection } from "@/types";

export interface HomeCollectionsProps {
  collections: Collection[];
}

const FALLBACK_CARDS = [
  {
    id: "wh-tshirts",
    slug: "t-shirts",
    title: "T-shirts Graphic & Vintage",
    meta: "8 pièces · 4 000 FCFA",
    description:
      "Coupes confortables, impressions nettes et coloris faciles à assortir au quotidien à Cotonou.",
    imageUrl: "/images/wearhouse/cutout-tshirt-old-navy-gris.png",
    href: `${ROUTES.boutique}?category=t-shirts`,
  },
  {
    id: "wh-pantalons",
    slug: "pantalons",
    title: "Pantalons Baggy & Barrel",
    meta: "Coupe ample · 7 000 FCFA",
    description:
      "Toile structurée, tombé fluide et teinte camel intemporelle pour compléter toutes vos tenues.",
    imageUrl: "/images/wearhouse/cutout-pantalon-baggy-barrel-camel.png",
    href: `${ROUTES.boutique}?category=pantalons`,
  },
  {
    id: "wh-marine",
    slug: "marine",
    title: "Sélection Marine & Cobalt",
    meta: "Drop Wearhouse_229",
    description:
      "Hudson Valley, Fighting 68 Bears et classiques graphiques aux contrastes francs.",
    imageUrl: "/images/wearhouse/cutout-tshirt-fighting-bears-marine.png",
    href: ROUTES.visualisation,
  },
  {
    id: "wh-blanc",
    slug: "clairs",
    title: "Éditions Claires & Raglan",
    meta: "Essentiels faciles",
    description:
      "Florida Rockets Raglan, Midnight Jacks et Southside Destroyers prêts à porter.",
    imageUrl: "/images/wearhouse/cutout-tshirt-florida-rockets-raglan.png",
    href: ROUTES.visualisation,
  },
] as const;

export function HomeCollections({ collections }: HomeCollectionsProps) {
  const useSeeded =
    collections.length > 0 &&
    collections.every((c) => !c.heroImageUrl?.startsWith("/images/collection-"));

  return (
    <section className="bg-[#F5F7FA] py-20 lg:py-24">
      <div className="mv-container">
        <MotionReveal>
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end lg:mb-12">
            <div>
              <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1E408A]">
                Catégories &amp; Ambiances
              </p>
              <h2 className="mt-2 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(1.85rem,3.2vw,2.5rem)] font-bold tracking-[-0.025em] text-[#0F1A2B]">
                Explorez le drop Wearhouse_229
              </h2>
            </div>
            <Link
              href={ROUTES.boutique}
              className="inline-flex items-center gap-1.5 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#0F1A2B] transition-colors hover:text-[#1E408A]"
            >
              Tout voir
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
            </Link>
          </div>
        </MotionReveal>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {useSeeded
            ? collections.slice(0, 4).map((collection, idx) => (
                <MotionReveal key={collection.id} delay={0.05 * idx}>
                  <Link
                    href={ROUTES.collectionDetail(collection.slug)}
                    className="group flex h-full flex-col overflow-hidden rounded-sm border border-[#E2E7EE] bg-white transition-all duration-300 hover:border-[#0F1A2B] hover:shadow-[0_18px_40px_-24px_rgba(15,26,43,0.3)]"
                  >
                    <div className="relative aspect-[4/4] w-full bg-[#EBEEF3] p-5 sm:p-6">
                      <div className="relative h-full w-full">
                        <Image
                          src={
                            collection.heroImageUrl ||
                            "/images/wearhouse/cutout-tshirt-old-navy-gris.png"
                          }
                          alt={collection.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                          className="object-contain transition-transform duration-500 ease-[var(--ease-wearhouse)] group-hover:scale-[1.06]"
                        />
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      {collection.season && (
                        <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.15em] text-[#1E408A]">
                          {collection.season}
                        </p>
                      )}
                      <h3 className="mt-1 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.15rem] font-semibold leading-snug text-[#0F1A2B] group-hover:text-[#1E408A]">
                        {collection.name}
                      </h3>
                      {collection.description && (
                        <p className="mt-1.5 line-clamp-2 font-sans text-[12.5px] leading-relaxed text-[#4B5668]">
                          {collection.description}
                        </p>
                      )}
                    </div>
                  </Link>
                </MotionReveal>
              ))
            : FALLBACK_CARDS.map((card, idx) => (
                <MotionReveal key={card.id} delay={0.05 * idx}>
                  <Link
                    href={card.href}
                    className="group flex h-full flex-col overflow-hidden rounded-sm border border-[#E2E7EE] bg-white transition-all duration-300 hover:border-[#0F1A2B] hover:shadow-[0_18px_40px_-24px_rgba(15,26,43,0.3)]"
                  >
                    <div className="relative aspect-[4/4] w-full bg-[#EBEEF3] p-5 sm:p-6">
                      <div className="relative h-full w-full">
                        <Image
                          src={card.imageUrl}
                          alt={card.title}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                          className="object-contain transition-transform duration-500 ease-[var(--ease-wearhouse)] group-hover:scale-[1.06]"
                        />
                      </div>
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.15em] text-[#1E408A]">
                        {card.meta}
                      </p>
                      <h3 className="mt-1 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.15rem] font-semibold leading-snug text-[#0F1A2B] group-hover:text-[#1E408A]">
                        {card.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 font-sans text-[12.5px] leading-relaxed text-[#4B5668]">
                        {card.description}
                      </p>
                    </div>
                  </Link>
                </MotionReveal>
              ))}
        </div>
      </div>
    </section>
  );
}
