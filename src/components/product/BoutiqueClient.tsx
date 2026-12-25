"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Box, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { Input } from "@/components/ui";
import { API_ROUTES, ROUTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { ApiResponse, Category, Product, ProductSortOption } from "@/types";
import {
  ProductFilters,
  ProductFiltersSidebar,
  type CatalogFilterState,
  type ColorOptionItem,
} from "./ProductFilters";
import { ProductGrid } from "./ProductGrid";

export interface BoutiqueClientProps {
  initialProducts: Product[];
  categories: Category[];
  availableColors: ColorOptionItem[];
}

export function BoutiqueClient({
  initialProducts,
  categories,
  availableColors,
}: BoutiqueClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [filters, setFilters] = useState<CatalogFilterState>({
    categorySlug: searchParams.get("category") ?? "",
    fabricType: searchParams.get("fabric") ?? "",
    sizeCode: searchParams.get("size") ?? "",
    colorSlug: searchParams.get("color") ?? "",
    minPrice: searchParams.get("minPrice") ?? "",
    maxPrice: searchParams.get("maxPrice") ?? "",
    inStockOnly: searchParams.get("inStock") === "1",
    has3DModelOnly:
      searchParams.get("view3d") === "1" || searchParams.get("has3d") === "1",
    sort: (searchParams.get("sort") as ProductSortOption) || "featured",
  });

  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [total, setTotal] = useState(initialProducts.length);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const catalogTopRef = useRef<HTMLElement>(null);

  const pageSize = 48;

  const [prevSearchParamsKey, setPrevSearchParamsKey] = useState(() =>
    searchParams.toString()
  );

  const searchParamsKey = searchParams.toString();
  if (searchParamsKey !== prevSearchParamsKey) {
    setPrevSearchParamsKey(searchParamsKey);
    const urlQ = searchParams.get("q") ?? "";
    const urlCategory = searchParams.get("category") ?? "";
    const urlView3d =
      searchParams.get("view3d") === "1" || searchParams.get("has3d") === "1";
    const urlSort =
      (searchParams.get("sort") as ProductSortOption) || "featured";

    if (query !== urlQ) {
      setQuery(urlQ);
      setPage(1);
    }
    if (
      filters.categorySlug !== urlCategory ||
      filters.has3DModelOnly !== urlView3d ||
      filters.sort !== urlSort
    ) {
      setFilters((prev) => ({
        ...prev,
        categorySlug: urlCategory,
        has3DModelOnly: urlView3d,
        sort: urlSort,
      }));
      setPage(1);
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (filters.categorySlug) params.set("category", filters.categorySlug);
    if (filters.fabricType) params.set("fabric", filters.fabricType);
    if (filters.sizeCode) params.set("size", filters.sizeCode);
    if (filters.colorSlug) params.set("color", filters.colorSlug);
    if (filters.minPrice) params.set("minPrice", filters.minPrice);
    if (filters.maxPrice) params.set("maxPrice", filters.maxPrice);
    if (filters.inStockOnly) params.set("inStock", "true");
    if (filters.has3DModelOnly) params.set("has3d", "true");
    if (filters.sort && filters.sort !== "featured") {
      params.set("sort", filters.sort);
    }
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${API_ROUTES.products}?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error("Impossible de charger le catalogue.");
        }
        const json = (await res.json()) as ApiResponse<Product[]>;
        if (!json.ok) {
          throw new Error(json.error.message);
        }
        setProducts(json.data);
        setTotal(json.meta?.count ?? json.data.length);
        setTotalPages(Math.max(1, json.meta?.totalPages ?? 1));
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Erreur lors du filtrage des produits."
        );
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, filters, page]);

  const handleFilterChange = (patch: Partial<CatalogFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.min(totalPages, Math.max(1, nextPage));
    if (clamped === page) return;
    setPage(clamped);
    catalogTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleReset = () => {
    setQuery("");
    setPage(1);
    setFilters({
      categorySlug: "",
      fabricType: "",
      sizeCode: "",
      colorSlug: "",
      minPrice: "",
      maxPrice: "",
      inStockOnly: false,
      has3DModelOnly: false,
      sort: "featured",
    });
    router.replace(ROUTES.boutique, { scroll: false });
  };

  const activeCategoryName = useMemo(() => {
    if (!filters.categorySlug) return null;
    return categories.find((c) => c.slug === filters.categorySlug)?.name ?? null;
  }, [categories, filters.categorySlug]);

  return (
    <div className="bg-[#F5F7FA] text-[#0F1A2B]">
      {/* En-tête moderne Wearhouse_229 */}
      <section className="border-b border-[#E2E7EE] bg-[#0F1A2B] py-12 text-[#F5F7FA] lg:py-16">
        <div className="mv-container">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#A67B52]/50 bg-[#A67B52]/15 px-2.5 py-1 font-sans text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E6C9A8]">
              Wearhouse_229 · Cotonou
            </span>
            <span className="font-sans text-[12px] font-medium text-[#F5F7FA]/80">
              T-shirts 4 000 FCFA · Pantalons 7 000 FCFA
            </span>
          </div>

          <div className="mt-4 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <h1 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(2rem,4vw,3.1rem)] font-bold leading-[1.06] tracking-[-0.025em] text-white">
                {activeCategoryName
                  ? activeCategoryName
                  : filters.has3DModelOnly
                    ? "Pièces interactives 3D"
                    : "La Boutique"}
              </h1>
              <p className="mt-2.5 max-w-xl font-sans text-[14.5px] leading-relaxed text-[#F5F7FA]/75">
                Toutes les vraies pièces disponibles en stock. Filtrez par catégorie, couleur, taille ou tri et commandez directement sur WhatsApp.
              </p>
            </div>

            <div className="w-full max-w-sm">
              <Input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Rechercher un t-shirt, pantalon…"
                aria-label="Rechercher dans la boutique"
                className="border-white/20 bg-white text-[#0F1A2B]"
                leftIcon={<Search className="h-4 w-4 text-[#4B5668]" aria-hidden="true" />}
                rightSlot={
                  query ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        setPage(1);
                      }}
                      aria-label="Effacer la recherche"
                      className="text-[#4B5668] hover:text-[#0F1A2B]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : undefined
                }
              />
            </div>
          </div>

          {/* Bandeau direct vers la Scène interactive 3D */}
          <div className="mt-7 flex flex-col items-start justify-between gap-3 rounded-sm border border-white/15 bg-white/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:px-5">
            <div className="flex items-center gap-3">
              <Box className="h-4 w-4 shrink-0 text-[#A67B52]" strokeWidth={1.8} aria-hidden="true" />
              <p className="font-sans text-[13px] text-[#F5F7FA]/88">
                Envie de tourner, bouger et secouer chaque vêtement avant de commander ?
              </p>
            </div>
            <Link
              href={ROUTES.visualisation}
              className="inline-flex shrink-0 items-center gap-1.5 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E6C9A8] transition-colors hover:text-white"
            >
              <span>Ouvrir la scène 3D interactive</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Catalogue + filtres */}
      <section ref={catalogTopRef} className="mv-container scroll-mt-20 py-8 lg:py-12">
        <ProductFilters
          filters={filters}
          categories={categories}
          availableColors={availableColors}
          totalResults={total}
          onChange={handleFilterChange}
          onReset={handleReset}
        />

        {error && (
          <div className="mt-6 rounded-sm border border-[#8C3B32]/30 bg-[#F3E6E4] px-4 py-3 text-[13px] text-[#8C3B32]">
            {error}
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
          <ProductFiltersSidebar
            filters={filters}
            categories={categories}
            availableColors={availableColors}
            onChange={handleFilterChange}
            onReset={handleReset}
          />

          <div className="min-w-0">
            <ProductGrid
              products={products}
              columns={3}
              loading={loading}
              skeletonCount={6}
              onResetFilters={handleReset}
            />

            {totalPages > 1 && (
              <nav
                aria-label="Pagination du catalogue"
                className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[#E2E7EE] pt-6 sm:flex-row"
              >
                <p className="font-sans text-[12px] tabular-nums text-[#4B5668]">
                  Affichage{" "}
                  <strong className="font-semibold text-[#0F1A2B]">
                    {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}
                  </strong>{" "}
                  sur <strong className="font-semibold text-[#0F1A2B]">{total}</strong>{" "}
                  pièces
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePageChange(page - 1)}
                    disabled={page <= 1 || loading}
                    aria-label="Page précédente"
                    className="inline-flex h-10 items-center gap-1 rounded-sm border border-[#E2E7EE] bg-white px-3 font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.7} />
                    <span>Précédent</span>
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                    (num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => handlePageChange(num)}
                        aria-current={page === num ? "page" : undefined}
                        className={cn(
                          "inline-flex h-10 w-10 items-center justify-center rounded-sm border font-sans text-[12px] font-semibold tabular-nums transition-colors",
                          page === num
                            ? "border-[#0F1A2B] bg-[#0F1A2B] text-[#F5F7FA]"
                            : "border-[#E2E7EE] bg-white text-[#0F1A2B] hover:border-[#0F1A2B]"
                        )}
                      >
                        {num}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => handlePageChange(page + 1)}
                    disabled={page >= totalPages || loading}
                    aria-label="Page suivante"
                    className="inline-flex h-10 items-center gap-1 rounded-sm border border-[#E2E7EE] bg-white px-3 font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span>Suivant</span>
                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                  </button>
                </div>
              </nav>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
