import { Suspense } from "react";
import type { Metadata } from "next";
import { BoutiqueClient } from "@/components/product/BoutiqueClient";
import type { ColorOptionItem } from "@/components/product/ProductFilters";
import { ProductCardSkeleton } from "@/components/ui";
import { getCategories, getProducts } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Boutique",
  description:
    "Découvrez le vestiaire Wearhouse_229 : t-shirts vintage & sport à 4 000 FCFA et pantalons baggy à 7 000 FCFA. Choisissez votre taille et commandez directement sur WhatsApp (+229 99 99 91 01).",
};

async function BoutiqueLoader() {
  const [productsRes, categoriesRes] = await Promise.all([
    getProducts({ pageSize: 48, sort: "featured" }),
    getCategories(),
  ]);

  const products = productsRes.data.items;
  const colorMap = new Map<string, ColorOptionItem>();

  for (const product of products) {
    for (const color of product.colors) {
      const slug = color.slug.toLowerCase();
      if (!colorMap.has(slug)) {
        colorMap.set(slug, {
          slug,
          name: color.name,
          hex: color.hex,
        });
      }
    }
  }

  return (
    <BoutiqueClient
      initialProducts={products}
      categories={categoriesRes.data}
      availableColors={Array.from(colorMap.values())}
    />
  );
}

function BoutiqueSkeleton() {
  return (
    <div className="mv-container py-16">
      <div className="mb-10 h-10 w-64 mv-skeleton" />
      <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <ProductCardSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
}

export default function BoutiquePage() {
  return (
    <Suspense fallback={<BoutiqueSkeleton />}>
      <BoutiqueLoader />
    </Suspense>
  );
}
