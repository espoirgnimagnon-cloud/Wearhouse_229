import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import { ProductDetailSkeleton } from "@/components/ui";
import { SEED_SETTINGS } from "@/data/catalog-seed";
import {
  getProductBySlug,
  getProducts,
  getStoreSettings,
} from "@/lib/data/repository";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
} from "@/lib/seo/jsonld";
import { buildProductMetadata } from "@/lib/seo/metadata";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [productRes, settingsRes] = await Promise.all([
    getProductBySlug(slug),
    getStoreSettings().catch(() => ({ data: SEED_SETTINGS, source: "demo" as const })),
  ]);

  if (!productRes.data) {
    return { title: "Pièce introuvable" };
  }

  return buildProductMetadata(productRes.data, settingsRes.data);
}

async function ProductPageContent({ params }: ProductPageProps) {
  const { slug } = await params;
  const [productRes, settingsRes] = await Promise.all([
    getProductBySlug(slug),
    getStoreSettings().catch(() => ({ data: SEED_SETTINGS, source: "demo" as const })),
  ]);

  const product = productRes.data;
  if (!product) {
    notFound();
  }

  const relatedRes = await getProducts({
    categorySlug: product.categorySlug || undefined,
    pageSize: 6,
  });

  const relatedProducts = relatedRes.data.items
    .filter((item) => item.id !== product.id)
    .slice(0, 4);

  const settings = settingsRes.data;
  const productJsonLd = buildProductJsonLd(product, settings);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Accueil", path: "/" },
    { name: "Boutique", path: "/boutique" },
    { name: product.name, path: `/produits/${encodeURIComponent(product.slug)}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ProductDetailClient
        product={product}
        relatedProducts={relatedProducts}
        settings={settings}
      />
    </>
  );
}

export default function ProductPage({ params }: ProductPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mv-container py-12">
          <ProductDetailSkeleton />
        </div>
      }
    >
      <ProductPageContent params={params} />
    </Suspense>
  );
}
