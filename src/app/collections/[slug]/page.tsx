import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ProductGrid } from "@/components/product/ProductGrid";
import { ProductCardSkeleton } from "@/components/ui";
import { SEED_SETTINGS } from "@/data/catalog-seed";
import { ROUTES } from "@/lib/constants";
import {
  getCollectionById,
  getProducts,
  getStoreSettings,
} from "@/lib/data/repository";
import { buildCollectionMetadata } from "@/lib/seo/metadata";

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [collectionRes, settingsRes] = await Promise.all([
    getCollectionById(slug),
    getStoreSettings().catch(() => ({ data: SEED_SETTINGS, source: "demo" as const })),
  ]);

  if (!collectionRes.data) {
    return { title: "Collection introuvable" };
  }

  return buildCollectionMetadata(collectionRes.data, settingsRes.data);
}

async function CollectionDetailLoader({ params }: CollectionPageProps) {
  const { slug } = await params;
  const collectionRes = await getCollectionById(slug);
  const collection = collectionRes.data;

  if (!collection) {
    notFound();
  }

  const productsRes = await getProducts({
    collectionId: collection.id,
    pageSize: 48,
  });

  return (
    <div className="bg-alabaster">
      {/* Fil d'Ariane */}
      <div className="border-b border-border/80 bg-cream/35">
        <nav
          aria-label="Fil d'Ariane"
          className="mv-container flex items-center gap-1.5 py-3 font-sans text-[11.5px] text-taupe"
        >
          <Link href={ROUTES.home} className="hover:text-obsidian">
            Accueil
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-taupe-light" aria-hidden="true" />
          <Link href={ROUTES.collections} className="hover:text-obsidian">
            Collections
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-taupe-light" aria-hidden="true" />
          <span className="font-medium text-obsidian">{collection.name}</span>
        </nav>
      </div>

      {/* Hero collection */}
      <section className="relative overflow-hidden border-b border-border bg-studio-dark">
        <Image
          src={collection.heroImageUrl || "/images/collection-silhouette.jpg"}
          alt={`Collection ${collection.name}`}
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/45 to-obsidian/35"
        />
        <div className="mv-container relative z-10 flex min-h-[340px] flex-col justify-end py-14 text-alabaster lg:min-h-[420px]">
          {collection.season && (
            <p className="mv-eyebrow text-brass-soft">{collection.season}</p>
          )}
          <h1 className="mv-display mt-3">{collection.name}</h1>
          {collection.description && (
            <p className="mt-4 max-w-2xl font-sans text-[15px] leading-relaxed text-alabaster/85">
              {collection.description}
            </p>
          )}
        </div>
      </section>

      {/* Grille produits */}
      <section className="mv-container py-14 lg:py-20">
        <div className="mb-8 flex items-center justify-between border-b border-border pb-4">
          <p className="font-sans text-[13px] text-taupe">
            <span className="font-medium text-obsidian">
              {productsRes.data.items.length}
            </span>{" "}
            pièce{productsRes.data.items.length > 1 ? "s" : ""} dans cette collection
          </p>
          <Link
            href={ROUTES.boutique}
            className="mv-link-underline font-sans text-[11px] font-medium uppercase tracking-[0.15em] text-obsidian"
          >
            Toute la boutique
          </Link>
        </div>

        <ProductGrid
          products={productsRes.data.items}
          columns={4}
          emptyTitle="Aucune pièce n’est encore rattachée à cette collection."
          emptyMessage="Découvrez l’ensemble du vestiaire disponible dans notre boutique."
        />
      </section>
    </div>
  );
}

export default function CollectionDetailPage({ params }: CollectionPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mv-container py-16">
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <ProductCardSkeleton key={idx} />
            ))}
          </div>
        </div>
      }
    >
      <CollectionDetailLoader params={params} />
    </Suspense>
  );
}
