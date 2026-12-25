import { ProductCardSkeleton } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";
import { ProductCard } from "./ProductCard";

export interface ProductGridProps {
  products: Product[];
  columns?: 3 | 4;
  loading?: boolean;
  skeletonCount?: number;
  emptyTitle?: string;
  emptyMessage?: string;
  onResetFilters?: () => void;
  className?: string;
}

export function ProductGrid({
  products,
  columns = 4,
  loading = false,
  skeletonCount = 8,
  emptyTitle = "Aucune pièce ne correspond à vos critères.",
  emptyMessage = "Essayez d’assouplir vos filtres de matière, de taille ou de prix pour découvrir le reste du vestiaire.",
  onResetFilters,
  className,
}: ProductGridProps) {
  const gridColsClass =
    columns === 3
      ? "grid-cols-2 md:grid-cols-3"
      : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

  if (loading) {
    return (
      <div className={cn("grid gap-x-4 gap-y-9 sm:gap-x-6 sm:gap-y-11", gridColsClass, className)}>
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <ProductCardSkeleton key={idx} />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="border border-border bg-cream/45 px-6 py-16 text-center">
        <p className="font-serif text-[1.6rem] text-obsidian">{emptyTitle}</p>
        <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-taupe">
          {emptyMessage}
        </p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-6 inline-flex h-10 items-center border border-obsidian bg-obsidian px-6 font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-alabaster transition-colors hover:bg-obsidian-soft"
          >
            Réinitialiser les filtres
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid gap-x-4 gap-y-9 sm:gap-x-6 sm:gap-y-11",
        gridColsClass,
        className
      )}
    >
      {products.map((product, index) => (
        <ProductCard
          key={product.id}
          product={product}
          priority={index < 4}
        />
      ))}
    </div>
  );
}
