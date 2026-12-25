import { Suspense } from "react";
import type { Metadata } from "next";
import { ShowroomStageClient } from "@/components/visualisation/ShowroomStageClient";
import {
  getCategories,
  getProducts,
  getStoreSettings,
} from "@/lib/data/repository";
import type { Product } from "@/types";

export const metadata: Metadata = {
  title: "La Scène — Visualisation 3D",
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

async function loadAllActiveProducts(): Promise<Product[]> {
  const firstPage = await getProducts({
    page: 1,
    pageSize: 100,
    sort: "featured",
  });

  const collected = new Map<string, Product>();
  for (const item of firstPage.data.items) {
    collected.set(item.id, item);
  }

  // Respecte proprement un éventuel plafond serveur (ex: PAGINATION.maxPageSize = 48)
  if (firstPage.data.totalPages > 1) {
    const pageNumbers = Array.from(
      { length: firstPage.data.totalPages - 1 },
      (_, idx) => idx + 2
    );
    const restPages = await Promise.all(
      pageNumbers.map((page) =>
        getProducts({
          page,
          pageSize: firstPage.data.pageSize,
          sort: "featured",
        })
      )
    );
    for (const res of restPages) {
      for (const item of res.data.items) {
        collected.set(item.id, item);
      }
    }
  }

  return Array.from(collected.values());
}

async function ShowroomLoader() {
  const [products, categoriesRes, settingsRes] = await Promise.all([
    loadAllActiveProducts(),
    getCategories(),
    getStoreSettings(),
  ]);

  return (
    <ShowroomStageClient
      products={products}
      categories={categoriesRes.data}
      settings={settingsRes.data}
    />
  );
}

function ShowroomSkeleton() {
  return (
    <div className="min-h-[calc(100dvh-76px)] bg-alabaster">
      <div className="border-b border-border bg-cream/45">
        <div className="mv-container py-8">
          <div className="h-3 w-44 mv-skeleton" />
          <div className="mt-3 h-10 w-80 max-w-full mv-skeleton" />
          <div className="mt-3 h-4 w-56 mv-skeleton" />
          <div className="mt-6 flex gap-2 overflow-hidden">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-9 w-28 shrink-0 mv-skeleton" />
            ))}
          </div>
        </div>
      </div>

      <div className="relative overflow-hidden border-b border-border bg-cream/35 px-6 py-16 sm:px-14">
        <div className="absolute inset-x-0 top-[46px] h-[6px] bg-brass/40" />
        <div className="flex gap-7 overflow-hidden pt-8">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="w-[248px] shrink-0 space-y-3">
              <div className="aspect-[3/4] w-full mv-skeleton" />
              <div className="h-3 w-20 mv-skeleton" />
              <div className="h-5 w-40 mv-skeleton" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function VisualisationPage() {
  return (
    <Suspense fallback={<ShowroomSkeleton />}>
      <ShowroomLoader />
    </Suspense>
  );
}
