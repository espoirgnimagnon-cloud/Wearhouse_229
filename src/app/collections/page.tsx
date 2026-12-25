import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MotionReveal } from "@/components/ui";
import { ROUTES } from "@/lib/constants";
import { getCollections } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Collections",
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

async function CollectionsLoader() {
  const { data: collections } = await getCollections();

  return (
    <div className="bg-alabaster">
      <section className="border-b border-border bg-cream/40 py-14 lg:py-20">
        <div className="mv-container">
          <p className="mv-eyebrow text-brass-dark">Archives & Saisons</p>
          <h1 className="mv-h1 mt-3 text-obsidian">Les Collections</h1>
          <p className="mv-body mt-3 max-w-2xl text-taupe">
            Chaque collection rassemble des silhouettes pensées comme un dialogue entre coupe architecturale, matière naturelle et fonctionnalité au quotidien.
          </p>
        </div>
      </section>

      <section className="mv-container py-14 lg:py-20">
        {collections.length === 0 ? (
          <div className="border border-border bg-cream/45 px-6 py-16 text-center">
            <p className="font-serif text-[1.6rem] text-obsidian">
              Aucune collection publiée pour le moment.
            </p>
            <Link
              href={ROUTES.boutique}
              className="mt-6 inline-flex h-11 items-center border border-obsidian bg-obsidian px-6 font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-alabaster"
            >
              Découvrir la boutique
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:gap-12">
            {collections.map((collection, idx) => (
              <MotionReveal key={collection.id} delay={0.06 * idx}>
                <Link
                  href={ROUTES.collectionDetail(collection.slug)}
                  className="group flex flex-col border border-border bg-ivory/60 transition-colors hover:border-border-strong hover:bg-ivory"
                >
                  <div className="relative aspect-[16/11] w-full overflow-hidden bg-studio">
                    <Image
                      src={
                        collection.heroImageUrl ||
                        "/images/collection-silhouette.jpg"
                      }
                      alt={`Collection ${collection.name}`}
                      fill
                      priority={idx < 2}
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover transition-transform duration-700 ease-[var(--ease-wearhouse)] group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
                    <div>
                      {collection.season && (
                        <p className="mv-eyebrow text-brass-dark">
                          {collection.season}
                        </p>
                      )}
                      <h2 className="mv-h2 mt-2 text-obsidian transition-colors group-hover:text-brass-dark">
                        {collection.name}
                      </h2>
                      {collection.description && (
                        <p className="mv-body mt-3 text-taupe">
                          {collection.description}
                        </p>
                      )}
                    </div>
                    <div className="mt-6 inline-flex items-center gap-2 font-sans text-[11.5px] font-medium uppercase tracking-[0.16em] text-obsidian">
                      Explorer la collection
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </Link>
              </MotionReveal>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function CollectionsPage() {
  return (
    <Suspense
      fallback={
        <div className="mv-container py-20">
          <div className="h-10 w-64 mv-skeleton" />
        </div>
      }
    >
      <CollectionsLoader />
    </Suspense>
  );
}
