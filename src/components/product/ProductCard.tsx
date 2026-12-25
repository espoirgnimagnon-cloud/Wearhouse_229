"use client";

import { useState, useSyncExternalStore, type MouseEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { Box, Heart } from "lucide-react";
import { BADGE_LABELS, FABRIC_LABELS, ROUTES } from "@/lib/constants";
import { cn, formatPrice } from "@/lib/utils";
import { useWishlistStore } from "@/store/wishlist-store";
import type { Product } from "@/types";

export interface ProductCardProps {
  product: Product;
  priority?: boolean;
  className?: string;
}

const emptySubscribe = () => () => {};

function isCutoutImage(url?: string): boolean {
  return Boolean(url && (url.includes("cutout-") || url.endsWith(".png")));
}

export function ProductCard({
  product,
  priority = false,
  className,
}: ProductCardProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [hovered, setHovered] = useState(false);
  const toggleItem = useWishlistStore((s) => s.toggleItem);
  const isWished = useWishlistStore((s) =>
    s.items.some((item) => item.productId === product.id)
  );

  const primaryImage =
    product.images.find((img) => img.isPrimary) ?? product.images[0];
  const secondaryImage = product.images.find(
    (img) => img.id !== primaryImage?.id && img.url.includes("back-")
  );
  const activeWished = mounted && isWished;

  const hasDiscount =
    typeof product.compareAtPrice === "number" &&
    product.compareAtPrice > product.price;

  const handleToggleWishlist = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    toggleItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      currency: product.currency,
      imageUrl: primaryImage?.url ?? "/images/wearhouse/cutout-tshirt-old-navy-gris.png",
    });
  };

  const primaryIsCutout = isCutoutImage(primaryImage?.url);
  const secondaryIsCutout = isCutoutImage(secondaryImage?.url);
  const visibleSizes = product.sizes.slice(0, 5);

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-sm border border-[#E2E7EE] bg-white transition-all duration-300 ease-[var(--ease-wearhouse)] hover:-translate-y-1 hover:border-[#0F1A2B]/70 hover:shadow-[0_20px_42px_-24px_rgba(15,26,43,0.32)]",
        className
      )}
    >
      <Link
        href={ROUTES.productDetail(product.slug)}
        className="flex h-full flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E408A]"
      >
        {/* Visuel studio gris perle #EBEEF3 sans jamais couper les manches */}
        <div
          className={cn(
            "relative aspect-[4/4.5] w-full overflow-hidden bg-[#EBEEF3]",
            primaryIsCutout ? "p-4 sm:p-6" : ""
          )}
        >
          {primaryImage ? (
            <div className="relative h-full w-full">
              <Image
                src={primaryImage.url}
                alt={primaryImage.alt || product.name}
                fill
                priority={priority}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className={cn(
                  "transition-all duration-500 ease-[var(--ease-wearhouse)]",
                  primaryIsCutout ? "object-contain" : "object-cover",
                  secondaryImage && hovered
                    ? "scale-[0.98] opacity-0"
                    : "scale-100 opacity-100 group-hover:scale-[1.05]"
                )}
              />
              {secondaryImage && (
                <Image
                  src={secondaryImage.url}
                  alt={secondaryImage.alt || `${product.name} — dos`}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  className={cn(
                    "transition-all duration-500 ease-[var(--ease-wearhouse)]",
                    secondaryIsCutout ? "object-contain" : "object-cover",
                    hovered ? "scale-[1.02] opacity-100" : "scale-100 opacity-0"
                  )}
                />
              )}
            </div>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[#4B5668]">
              <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em]">
                Wearhouse_229
              </span>
            </div>
          )}

          {/* Badges haut gauche */}
          <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5 sm:left-3 sm:top-3">
            {product.model3d && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-[#0F1A2B] px-2 py-1 font-sans text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#F5F7FA]">
                <Box className="h-3 w-3 text-[#A67B52]" strokeWidth={1.8} aria-hidden="true" />
                3D
              </span>
            )}
            {product.badge && (
              <span className="inline-flex items-center rounded-sm border border-[#0F1A2B]/15 bg-white/92 px-2 py-1 font-sans text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#0F1A2B] backdrop-blur-sm">
                {BADGE_LABELS[product.badge]}
              </span>
            )}
            {product.totalStock === 0 && (
              <span className="inline-flex items-center rounded-sm bg-[#8C3B32] px-2 py-1 font-sans text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white">
                Épuisé
              </span>
            )}
          </div>

          {/* Bouton favori haut droite */}
          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={
              activeWished
                ? `Retirer ${product.name} des favoris`
                : `Ajouter ${product.name} aux favoris`
            }
            aria-pressed={activeWished}
            className={cn(
              "absolute right-2.5 top-2.5 inline-flex h-9 w-9 items-center justify-center rounded-sm border transition-all duration-200 sm:right-3 sm:top-3",
              activeWished
                ? "border-[#1E408A] bg-[#1E408A] text-white"
                : "border-[#E2E7EE] bg-white/92 text-[#0F1A2B] backdrop-blur-sm hover:border-[#0F1A2B]"
            )}
          >
            <Heart
              className="h-4 w-4"
              strokeWidth={1.8}
              fill={activeWished ? "currentColor" : "none"}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Informations produit */}
        <div className="flex flex-1 flex-col p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-sans text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4B5668]">
              {FABRIC_LABELS[product.fabricType]}
            </span>
            {product.colors.length > 0 && (
              <div
                className="flex items-center gap-1"
                aria-label={`${product.colors.length} coloris`}
              >
                {product.colors.slice(0, 4).map((color) => (
                  <span
                    key={color.id}
                    title={color.name}
                    className="h-2.5 w-2.5 rounded-full border border-[#0F1A2B]/25"
                    style={{ backgroundColor: color.hex }}
                  />
                ))}
              </div>
            )}
          </div>

          <h3 className="mt-1.5 line-clamp-2 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.02rem] font-semibold leading-snug text-[#0F1A2B] transition-colors group-hover:text-[#1E408A] sm:text-[1.08rem]">
            {product.name}
          </h3>

          {/* Tailles disponibles */}
          {visibleSizes.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1">
              {visibleSizes.map((size) => {
                const available = product.variants.some(
                  (v) => v.sizeId === size.id && v.isAvailable && v.stock > 0
                );
                return (
                  <span
                    key={size.id}
                    className={cn(
                      "inline-flex min-w-[24px] items-center justify-center rounded-[2px] border px-1 py-0.5 font-sans text-[9.5px] font-semibold uppercase",
                      available
                        ? "border-[#E2E7EE] bg-[#F5F7FA] text-[#0F1A2B]"
                        : "border-[#E2E7EE]/70 text-[#4B5668]/45 line-through"
                    )}
                  >
                    {size.code}
                  </span>
                );
              })}
              {product.sizes.length > 5 && (
                <span className="font-sans text-[9.5px] text-[#4B5668]">
                  +{product.sizes.length - 5}
                </span>
              )}
            </div>
          )}

          {/* Prix bien lisible */}
          <div className="mt-auto flex items-baseline justify-between gap-2 border-t border-[#E2E7EE]/80 pt-3 mt-3">
            <div className="flex items-baseline gap-2">
              <span className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.08rem] font-bold tabular-nums text-[#0F1A2B] sm:text-[1.15rem]">
                {formatPrice(product.price, product.currency)}
              </span>
              {hasDiscount && product.compareAtPrice && (
                <span className="font-sans text-[11.5px] tabular-nums text-[#4B5668]/70 line-through">
                  {formatPrice(product.compareAtPrice, product.currency)}
                </span>
              )}
            </div>
            <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1E408A] group-hover:underline">
              Voir
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
