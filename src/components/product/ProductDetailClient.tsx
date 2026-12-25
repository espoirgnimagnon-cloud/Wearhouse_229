"use client";

import { useMemo, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  Box,
  Check,
  ChevronRight,
  Heart,
  ImageIcon,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { Studio3DSkeleton } from "@/components/ui";
import {
  BADGE_LABELS,
  FABRIC_DESCRIPTIONS,
  FABRIC_LABELS,
  FIT_LABELS,
  ROUTES,
  SILHOUETTE_LABELS,
} from "@/lib/constants";
import { cn, formatPrice } from "@/lib/utils";
import { buildWhatsAppProductUrl, sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import type { Product, StoreSettings } from "@/types";
import { ProductCard } from "./ProductCard";
import { SizeGuideModal } from "./SizeGuideModal";

const GarmentViewer3D = dynamic(
  () =>
    import("@/components/three/GarmentViewer3D").then((m) => m.GarmentViewer3D),
  {
    ssr: false,
    loading: () => <Studio3DSkeleton dark={false} />,
  }
);

export interface ProductDetailClientProps {
  product: Product;
  relatedProducts: Product[];
  settings: StoreSettings;
}

const WHATSAPP_FALLBACK = "22999999101";
const emptySubscribe = () => () => {};

function resolveWhatsAppNumber(raw?: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits || digits === "33600000000") return WHATSAPP_FALLBACK;
  return digits;
}

function isCutoutImage(url?: string): boolean {
  return Boolean(url && (url.includes("cutout-") || url.endsWith(".png")));
}

export function ProductDetailClient({
  product,
  relatedProducts,
  settings,
}: ProductDetailClientProps) {
  const addItem = useCartStore((s) => s.addItem);
  const setCartOpen = useCartStore((s) => s.setOpen);
  const toggleWishlist = useWishlistStore((s) => s.toggleItem);
  const isWished = useWishlistStore((s) =>
    s.items.some((item) => item.productId === product.id)
  );

  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const defaultColor =
    product.colors.find((c) => c.isDefault) ?? product.colors[0];

  const [selectedColorId, setSelectedColorId] = useState(defaultColor?.id ?? "");
  // Choix obligatoire de la taille — initialisé à null !
  const [selectedSizeId, setSelectedSizeId] = useState<string | null>(null);
  const [sizeError, setSizeError] = useState(false);
  const [sizeHighlight, setSizeHighlight] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [activeMediaMode, setActiveMediaMode] = useState<"3d" | "photo">(
    product.model3d ? "3d" : "photo"
  );
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const sizeSectionRef = useRef<HTMLDivElement>(null);

  const selectedColor = useMemo(
    () => product.colors.find((c) => c.id === selectedColorId) ?? product.colors[0],
    [product.colors, selectedColorId]
  );

  const selectedSize = useMemo(
    () =>
      selectedSizeId
        ? product.sizes.find((s) => s.id === selectedSizeId)
        : undefined,
    [product.sizes, selectedSizeId]
  );

  const activeVariant = useMemo(() => {
    if (!selectedSize) return undefined;
    return product.variants.find(
      (v) => v.colorId === selectedColor?.id && v.sizeId === selectedSize.id
    );
  }, [product.variants, selectedColor, selectedSize]);

  const sortedImages = useMemo(
    () => [...product.images].sort((a, b) => a.sortOrder - b.sortOrder),
    [product.images]
  );

  const activeImage =
    sortedImages[activeImageIndex] ??
    sortedImages.find((img) => img.isPrimary) ??
    sortedImages[0];

  const effectivePrice = activeVariant?.price ?? product.price;
  const effectiveCompareAt =
    activeVariant?.compareAtPrice ?? product.compareAtPrice;
  const effectiveStock = selectedSize
    ? (activeVariant?.stock ?? 0)
    : product.totalStock;
  const isSelectedSizeOutOfStock = Boolean(
    selectedSize &&
      (!activeVariant || !activeVariant.isAvailable || activeVariant.stock <= 0)
  );
  const effectiveFabric = selectedColor?.fabricOverride ?? product.fabricType;
  const activeWished = mounted && isWished;

  const productUrl =
    mounted && typeof window !== "undefined" ? window.location.href : undefined;

  const whatsappUrl = buildWhatsAppProductUrl({
    whatsappNumber: resolveWhatsAppNumber(settings.whatsappNumber),
    productName: product.name,
    sku: activeVariant?.sku ?? product.sku,
    price: effectivePrice,
    currency: product.currency,
    size: selectedSize?.code,
    color: selectedColor?.name,
    quantity,
    productUrl,
    inquiryType: "order",
  });

  const promptChooseSize = () => {
    setSizeError(true);
    setSizeHighlight(true);
    sizeSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
    const firstBtn = sizeSectionRef.current?.querySelector<HTMLButtonElement>(
      "button[data-size-available='true']"
    );
    firstBtn?.focus();
    window.setTimeout(() => setSizeHighlight(false), 900);
  };

  const handleSelectColor = (colorId: string) => {
    setSelectedColorId(colorId);
    const matchingImageIdx = sortedImages.findIndex((img) => img.colorId === colorId);
    if (matchingImageIdx !== -1) {
      setActiveImageIndex(matchingImageIdx);
    }
    setQuantity(1);
    setAddedFeedback(false);
  };

  const handleAddToCart = () => {
    if (!selectedSizeId || !selectedSize) {
      promptChooseSize();
      return;
    }
    if (!activeVariant || !activeVariant.isAvailable || activeVariant.stock <= 0) {
      return;
    }

    const primaryUrl =
      sortedImages.find((img) => img.colorId === selectedColor?.id)?.url ??
      sortedImages.find((img) => img.isPrimary)?.url ??
      sortedImages[0]?.url ??
      "/images/wearhouse/cutout-tshirt-old-navy-gris.png";

    addItem({
      productId: product.id,
      variantId: activeVariant.id,
      slug: product.slug,
      sku: activeVariant.sku ?? product.sku,
      name: product.name,
      price: activeVariant.price,
      currency: product.currency,
      quantity,
      colorId: selectedColor?.id ?? "default",
      colorName: selectedColor?.name ?? "Standard",
      colorHex: selectedColor?.hex ?? "#0F1A2B",
      sizeId: selectedSize.id,
      sizeCode: selectedSize.code,
      imageUrl: primaryUrl,
      fabricType: effectiveFabric,
      maxStock: Math.max(1, activeVariant.stock),
    });

    setAddedFeedback(true);
    setCartOpen(true);
    window.setTimeout(() => setAddedFeedback(false), 2200);
  };

  const handleWhatsAppClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!selectedSizeId || !selectedSize) {
      e.preventDefault();
      promptChooseSize();
    }
  };

  const handleToggleWishlist = () => {
    const primary =
      sortedImages.find((img) => img.isPrimary) ?? sortedImages[0];
    toggleWishlist({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: effectivePrice,
      currency: product.currency,
      imageUrl: primary?.url ?? "/images/wearhouse/cutout-tshirt-old-navy-gris.png",
    });
  };

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${product.name} — Wearhouse_229`,
          text: product.shortDescription,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareFeedback("Lien copié");
      window.setTimeout(() => setShareFeedback(null), 2200);
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        setShareFeedback("Lien copié");
        window.setTimeout(() => setShareFeedback(null), 2200);
      } catch {
        setShareFeedback("Impossible de copier");
        window.setTimeout(() => setShareFeedback(null), 2200);
      }
    }
  };

  const activeIsCutout = isCutoutImage(activeImage?.url);

  return (
    <div className="bg-[#F5F7FA] text-[#0F1A2B]">
      {/* Fil d'Ariane */}
      <div className="border-b border-[#E2E7EE] bg-white">
        <nav
          aria-label="Fil d'Ariane"
          className="mv-container flex flex-wrap items-center gap-1.5 py-3 font-sans text-[11.5px] text-[#4B5668]"
        >
          <Link href={ROUTES.home} className="hover:text-[#0F1A2B]">
            Accueil
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[#4B5668]/50" aria-hidden="true" />
          <Link href={ROUTES.boutique} className="hover:text-[#0F1A2B]">
            Boutique
          </Link>
          {product.categorySlug && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-[#4B5668]/50" aria-hidden="true" />
              <Link
                href={`${ROUTES.boutique}?category=${encodeURIComponent(product.categorySlug)}`}
                className="capitalize hover:text-[#0F1A2B]"
              >
                {product.categorySlug.replaceAll("-", " ")}
              </Link>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5 text-[#4B5668]/50" aria-hidden="true" />
          <span className="truncate font-semibold text-[#0F1A2B]">{product.name}</span>
        </nav>
      </div>

      {/* Bloc principal produit */}
      <section className="mv-container py-8 lg:py-14">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Gauche : Studio 3D souple + Miniatures photos réelles */}
          <div className="space-y-4 lg:col-span-7">
            {product.model3d && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  className="inline-flex rounded-sm border border-[#E2E7EE] bg-white p-0.5"
                  role="tablist"
                  aria-label="Mode d'affichage du produit"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeMediaMode === "3d"}
                    onClick={() => setActiveMediaMode("3d")}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-sm px-3.5 py-2 font-sans text-[11px] font-semibold uppercase tracking-[0.13em] transition-colors",
                      activeMediaMode === "3d"
                        ? "bg-[#0F1A2B] text-[#F5F7FA]"
                        : "text-[#4B5668] hover:text-[#0F1A2B]"
                    )}
                  >
                    <Box className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                    Vue 3D souple
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeMediaMode === "photo"}
                    onClick={() => setActiveMediaMode("photo")}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-sm px-3.5 py-2 font-sans text-[11px] font-semibold uppercase tracking-[0.13em] transition-colors",
                      activeMediaMode === "photo"
                        ? "bg-[#0F1A2B] text-[#F5F7FA]"
                        : "text-[#4B5668] hover:text-[#0F1A2B]"
                    )}
                  >
                    <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                    Photos ({sortedImages.length})
                  </button>
                </div>

                {activeMediaMode === "3d" && (
                  <span className="hidden items-center gap-1.5 font-sans text-[11.5px] font-medium text-[#4B5668] sm:inline-flex">
                    <Sparkles className="h-3.5 w-3.5 text-[#1E408A]" aria-hidden="true" />
                    Tourner · Bouger · Secouer
                  </span>
                )}
              </div>
            )}

            {/* Scène principale */}
            {activeMediaMode === "3d" && product.model3d ? (
              <GarmentViewer3D
                model={product.model3d}
                productName={product.name}
                colorHex={selectedColor?.hex ?? product.model3d.defaultColorHex}
                fabricType={effectiveFabric}
                fallbackImageUrl={activeImage?.url}
                defaultTheme="light"
                className="aspect-[4/5] w-full rounded-sm border-[#E2E7EE] bg-[#EBEEF3]"
              />
            ) : (
              <div
                className={cn(
                  "relative aspect-[4/5] w-full overflow-hidden rounded-sm border border-[#E2E7EE] bg-[#EBEEF3]",
                  activeIsCutout ? "p-6 sm:p-10" : ""
                )}
              >
                {activeImage && (
                  <div className="relative h-full w-full">
                    <Image
                      src={activeImage.url}
                      alt={activeImage.alt || product.name}
                      fill
                      priority
                      sizes="(max-width: 1024px) 100vw, 58vw"
                      className={activeIsCutout ? "object-contain" : "object-cover"}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Miniatures */}
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {product.model3d && (
                <button
                  type="button"
                  onClick={() => setActiveMediaMode("3d")}
                  aria-label="Activer la vue 3D"
                  className={cn(
                    "relative flex h-24 w-[80px] shrink-0 flex-col items-center justify-center gap-1 rounded-sm border bg-white transition-colors",
                    activeMediaMode === "3d"
                      ? "border-[#0F1A2B] text-[#0F1A2B]"
                      : "border-[#E2E7EE] text-[#4B5668] hover:border-[#0F1A2B]/60"
                  )}
                >
                  <Box className="h-5 w-5 text-[#1E408A]" strokeWidth={1.7} aria-hidden="true" />
                  <span className="font-sans text-[9.5px] font-bold uppercase tracking-[0.1em]">
                    3D
                  </span>
                </button>
              )}

              {sortedImages.map((img, idx) => {
                const isSelected =
                  activeMediaMode === "photo" && idx === activeImageIndex;
                const thumbIsCutout = isCutoutImage(img.url);
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => {
                      setActiveImageIndex(idx);
                      setActiveMediaMode("photo");
                    }}
                    aria-label={`Afficher photo ${idx + 1} de ${product.name}`}
                    className={cn(
                      "relative h-24 w-[80px] shrink-0 overflow-hidden rounded-sm border bg-[#EBEEF3] transition-all",
                      thumbIsCutout ? "p-1.5" : "",
                      isSelected
                        ? "border-[#0F1A2B] opacity-100"
                        : "border-[#E2E7EE] opacity-75 hover:opacity-100"
                    )}
                  >
                    <div className="relative h-full w-full">
                      <Image
                        src={img.url}
                        alt={img.alt || product.name}
                        fill
                        sizes="80px"
                        className={thumbIsCutout ? "object-contain" : "object-cover"}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Droite : Fiche & Commande WhatsApp directe */}
          <div className="flex flex-col lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2">
              {product.model3d && (
                <span className="inline-flex items-center gap-1 rounded-sm bg-[#0F1A2B] px-2.5 py-1 font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-[#F5F7FA]">
                  <Box className="h-3 w-3 text-[#A67B52]" strokeWidth={1.8} />
                  3D interactive
                </span>
              )}
              {product.badge && (
                <span className="inline-flex items-center rounded-sm border border-[#E2E7EE] bg-white px-2.5 py-1 font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0F1A2B]">
                  {BADGE_LABELS[product.badge]}
                </span>
              )}
              <span className="ml-auto font-sans text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#4B5668]">
                Réf. {activeVariant?.sku ?? product.sku}
              </span>
            </div>

            <h1 className="mt-4 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(1.9rem,3.4vw,2.6rem)] font-bold leading-[1.08] tracking-[-0.025em] text-[#0F1A2B]">
              {product.name}
            </h1>

            <div className="mt-3 flex items-baseline gap-3">
              <span className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.95rem] font-bold tabular-nums text-[#1E408A]">
                {formatPrice(effectivePrice, product.currency)}
              </span>
              {effectiveCompareAt && effectiveCompareAt > effectivePrice && (
                <span className="font-sans text-[15px] tabular-nums text-[#4B5668]/70 line-through">
                  {formatPrice(effectiveCompareAt, product.currency)}
                </span>
              )}
            </div>

            <p className="mt-4 font-sans text-[14.5px] leading-relaxed text-[#4B5668]">
              {product.shortDescription}
            </p>

            {/* Coloris */}
            {product.colors.length > 0 && (
              <div className="mt-6 space-y-2.5 border-t border-[#E2E7EE] pt-5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.15em] text-[#0F1A2B]">
                    Coloris
                  </span>
                  <span className="font-sans font-medium text-[#4B5668]">
                    {selectedColor?.name}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => {
                    const selected = color.id === selectedColor?.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => handleSelectColor(color.id)}
                        aria-label={`Choisir la couleur ${color.name}`}
                        aria-pressed={selected}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-sm border px-3 py-2 font-sans text-[12px] font-medium transition-colors",
                          selected
                            ? "border-[#0F1A2B] bg-white text-[#0F1A2B]"
                            : "border-[#E2E7EE] bg-white/60 text-[#4B5668] hover:border-[#0F1A2B]/60 hover:text-[#0F1A2B]"
                        )}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-[#0F1A2B]/20"
                          style={{ backgroundColor: color.hex }}
                          aria-hidden="true"
                        />
                        <span>{color.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sélecteur de taille OBLIGATOIRE */}
            <div
              ref={sizeSectionRef}
              className={cn(
                "mt-6 rounded-sm border p-4 transition-all duration-300",
                sizeHighlight
                  ? "border-[#1E408A] bg-[#1E408A]/8 ring-2 ring-[#1E408A]/40"
                  : sizeError && !selectedSizeId
                    ? "border-[#8C3B32] bg-[#F3E6E4]/60"
                    : "border-[#E2E7EE] bg-white"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.15em] text-[#0F1A2B]">
                  Taille <span className="text-[#1E408A]">*</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 font-sans text-[11.5px] font-medium text-[#1E408A] hover:underline"
                >
                  <Ruler className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                  Guide des tailles
                </button>
              </div>

              <div
                className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6"
                role="radiogroup"
                aria-label="Sélectionnez votre taille"
              >
                {product.sizes.map((size) => {
                  const variant = product.variants.find(
                    (v) =>
                      v.colorId === selectedColor?.id && v.sizeId === size.id
                  );
                  const outOfStock = variant
                    ? variant.stock <= 0 || !variant.isAvailable
                    : false;
                  const selected = size.id === selectedSizeId;

                  return (
                    <button
                      key={size.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-size-available={!outOfStock ? "true" : "false"}
                      onClick={() => {
                        setSelectedSizeId(size.id);
                        setSizeError(false);
                        setQuantity(1);
                        setAddedFeedback(false);
                      }}
                      className={cn(
                        "relative flex h-11 items-center justify-center rounded-sm border font-sans text-[12px] font-semibold transition-all",
                        selected
                          ? "border-[#0F1A2B] bg-[#0F1A2B] text-[#F5F7FA]"
                          : outOfStock
                            ? "border-[#E2E7EE] bg-[#F5F7FA] text-[#4B5668]/45 line-through"
                            : "border-[#E2E7EE] bg-[#F5F7FA] text-[#0F1A2B] hover:border-[#0F1A2B]"
                      )}
                    >
                      {size.code}
                    </button>
                  );
                })}
              </div>

              {sizeError && !selectedSizeId ? (
                <p role="alert" className="mt-2.5 font-sans text-[12px] font-medium text-[#8C3B32]">
                  Choisissez votre taille pour commander sur WhatsApp ou ajouter au panier.
                </p>
              ) : selectedSize ? (
                <p className="mt-2.5 font-sans text-[12px] text-[#4B5668]">
                  Taille sélectionnée :{" "}
                  <strong className="font-semibold text-[#0F1A2B]">
                    {selectedSize.code}
                  </strong>
                  {isSelectedSizeOutOfStock
                    ? " — Indisponible actuellement"
                    : ` — ${effectiveStock} disponible${effectiveStock > 1 ? "s" : ""}`}
                </p>
              ) : (
                <p className="mt-2.5 font-sans text-[12px] text-[#4B5668]">
                  Sélection obligatoire avant commande.
                </p>
              )}
            </div>

            {/* Quantité */}
            <div className="mt-5 flex items-center justify-between border-y border-[#E2E7EE] py-3.5">
              <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4B5668]">
                Quantité
              </span>
              <div className="inline-flex items-center rounded-sm border border-[#E2E7EE] bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Diminuer la quantité"
                  className="inline-flex h-9 w-9 items-center justify-center text-[#0F1A2B] hover:bg-[#EBEEF3]"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="inline-flex min-w-[34px] items-center justify-center font-sans text-[13px] font-semibold tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) =>
                      Math.min(Math.max(1, effectiveStock || 10), q + 1)
                    )
                  }
                  disabled={
                    isSelectedSizeOutOfStock ||
                    (Boolean(selectedSize) && quantity >= effectiveStock)
                  }
                  aria-label="Augmenter la quantité"
                  className="inline-flex h-9 w-9 items-center justify-center text-[#0F1A2B] hover:bg-[#EBEEF3] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Boutons d'action */}
            <div className="mt-6 space-y-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleWhatsAppClick}
                className={cn(
                  "flex h-[52px] w-full items-center justify-center gap-2.5 rounded-sm px-6 font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-white transition-colors",
                  isSelectedSizeOutOfStock
                    ? "pointer-events-none bg-[#4B5668]/50"
                    : !selectedSizeId
                      ? "bg-[#167A56]/92 hover:bg-[#167A56]"
                      : "bg-[#167A56] hover:bg-[#116144]"
                )}
              >
                <MessageCircle className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                {isSelectedSizeOutOfStock
                  ? "Rupture pour cette taille"
                  : !selectedSizeId
                    ? "Choisir une taille (WhatsApp)"
                    : "Commander sur WhatsApp"}
              </a>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={isSelectedSizeOutOfStock}
                  onClick={handleAddToCart}
                  className={cn(
                    "flex h-12 flex-1 items-center justify-center gap-2 rounded-sm border px-5 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] transition-colors",
                    isSelectedSizeOutOfStock
                      ? "cursor-not-allowed border-[#E2E7EE] bg-[#EBEEF3] text-[#4B5668]"
                      : addedFeedback
                        ? "border-[#167A56] bg-[#167A56] text-white"
                        : !selectedSizeId
                          ? "border-[#1E408A] bg-white text-[#1E408A] hover:bg-[#1E408A] hover:text-white"
                          : "border-[#0F1A2B] bg-[#0F1A2B] text-[#F5F7FA] hover:bg-[#1E408A] hover:border-[#1E408A]"
                  )}
                >
                  {addedFeedback ? (
                    <>
                      <Check className="h-4 w-4" strokeWidth={2} />
                      <span>Ajouté au panier</span>
                    </>
                  ) : !selectedSizeId ? (
                    <span>Choisir une taille</span>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" strokeWidth={1.7} />
                      <span>Ajouter au panier</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  aria-label={
                    activeWished
                      ? "Retirer des favoris"
                      : "Ajouter aux favoris"
                  }
                  aria-pressed={activeWished}
                  className={cn(
                    "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-sm border transition-colors",
                    activeWished
                      ? "border-[#1E408A] bg-[#1E408A] text-white"
                      : "border-[#E2E7EE] bg-white text-[#0F1A2B] hover:border-[#0F1A2B]"
                  )}
                >
                  <Heart
                    className="h-5 w-5"
                    strokeWidth={1.7}
                    fill={activeWished ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <div className="flex items-center justify-between pt-1 text-[12px] text-[#4B5668]">
                <Link
                  href={ROUTES.visualisation}
                  className="inline-flex items-center gap-1.5 font-medium text-[#1E408A] hover:underline"
                >
                  <Box className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                  Ouvrir dans la scène 3D
                </Link>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 hover:text-[#0F1A2B]"
                >
                  <Share2 className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                  {shareFeedback ?? "Partager"}
                </button>
              </div>
            </div>

            {/* Transparence livraison Cotonou / Bénin */}
            <div className="mt-7 grid grid-cols-1 gap-3 rounded-sm border border-[#E2E7EE] bg-white p-4 font-sans text-[12.5px] text-[#4B5668] sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1E408A]" strokeWidth={1.7} aria-hidden="true" />
                <span>Livraison rapide &amp; remise en main propre sur Cotonou et au Bénin.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#167A56]" strokeWidth={1.7} aria-hidden="true" />
                <span>Sans compte client · Paiement et disponibilité confirmés directement sur WhatsApp (+229 99 99 91 01).</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Détails textile */}
      <section className="border-t border-[#E2E7EE] bg-white py-14 lg:py-20">
        <div className="mv-container grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="space-y-4 lg:col-span-6">
            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1E408A]">
              À propos de la pièce
            </p>
            <h2 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.8rem] font-bold tracking-[-0.02em] text-[#0F1A2B]">
              {SILHOUETTE_LABELS[product.silhouette]} · Coupe {FIT_LABELS[product.fit].toLowerCase()}
            </h2>
            <p className="whitespace-pre-line font-sans text-[14.5px] leading-relaxed text-[#4B5668]">
              {product.description}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:col-span-6">
            <div className="space-y-2 border-t-2 border-[#0F1A2B] pt-4">
              <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0F1A2B]">
                Matière
              </h3>
              <p className="text-[14px] font-semibold text-[#0F1A2B]">
                {product.composition || FABRIC_LABELS[product.fabricType]}
              </p>
              <p className="text-[12.5px] leading-relaxed text-[#4B5668]">
                {FABRIC_DESCRIPTIONS[product.fabricType]}
              </p>
            </div>

            <div className="space-y-2 border-t-2 border-[#0F1A2B] pt-4">
              <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0F1A2B]">
                Disponibilité
              </h3>
              <p className="text-[14px] font-semibold text-[#0F1A2B]">
                Stock réel Wearhouse_229 — Cotonou
              </p>
              <p className="text-[12.5px] leading-relaxed text-[#4B5668]">
                Chaque pièce est photographiée réellement avant mise en ligne et vérifiée directement sur WhatsApp.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pièces associées */}
      {relatedProducts.length > 0 && (
        <section className="border-t border-[#E2E7EE] bg-[#F5F7FA] py-16 lg:py-20">
          <div className="mv-container">
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1E408A]">
                  Compléter le look
                </p>
                <h2 className="mt-2 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.85rem] font-bold tracking-[-0.02em] text-[#0F1A2B]">
                  Autres pièces disponibles
                </h2>
              </div>
              <Link
                href={ROUTES.boutique}
                className="font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#0F1A2B] hover:text-[#1E408A]"
              >
                Toute la boutique
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-4">
              {relatedProducts.slice(0, 4).map((related) => (
                <ProductCard key={related.id} product={related} />
              ))}
            </div>
          </div>
        </section>
      )}

      <SizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        fit={product.fit}
      />
    </div>
  );
}
