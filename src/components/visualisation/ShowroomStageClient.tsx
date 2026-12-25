"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  GalleryHorizontal,
  Heart,
  LayoutGrid,
  MessageCircle,
  MousePointer2,
  Pause,
  Rotate3D,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { Studio3DSkeleton } from "@/components/ui";
import {
  BADGE_LABELS,
  FABRIC_LABELS,
  FIT_LABELS,
  ROUTES,
  SILHOUETTE_LABELS,
} from "@/lib/constants";
import { cn, formatPrice } from "@/lib/utils";
import { buildWhatsAppProductUrl, sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import type {
  Category,
  FabricType,
  Product,
  ProductColor,
  ProductVariant,
  StoreSettings,
} from "@/types";

const StageInspectViewer3D = dynamic(
  () =>
    import("@/components/three/StageInspectViewer3D").then(
      (m) => m.StageInspectViewer3D
    ),
  {
    ssr: false,
    loading: () => (
      <Studio3DSkeleton
        dark={false}
        className="h-full min-h-[340px] w-full rounded-none sm:min-h-[440px]"
      />
    ),
  }
);

export interface ShowroomStageClientProps {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
}

type ViewMode = "stage" | "grid";

const WHATSAPP_FALLBACK = "22999999101";
const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const emptySubscribe = () => () => {};

function resolveWhatsAppNumber(raw?: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits || digits === "33600000000") return WHATSAPP_FALLBACK;
  return digits;
}

function getPrimaryImageUrl(product: Product): string {
  const primary =
    product.images.find((img) => img.isPrimary) ?? product.images[0];
  return primary?.url ?? "/images/wearhouse/cutout-tshirt-old-navy-gris.png";
}

function isCutoutImage(url?: string): boolean {
  return Boolean(url && (url.includes("cutout-") || url.endsWith(".png")));
}

function getDefaultColor(product: Product): ProductColor | undefined {
  return product.colors.find((c) => c.isDefault) ?? product.colors[0];
}

function resolveVariant(
  product: Product,
  colorId: string | null,
  sizeId: string | null
): ProductVariant | undefined {
  if (!colorId || !sizeId) return undefined;
  return product.variants.find(
    (v) => v.colorId === colorId && v.sizeId === sizeId
  );
}

function isSizeAvailableForColor(
  product: Product,
  colorId: string | null,
  sizeId: string
): boolean {
  if (!colorId) {
    return product.variants.some(
      (v) => v.sizeId === sizeId && v.isAvailable && v.stock > 0
    );
  }
  const exact = product.variants.find(
    (v) => v.colorId === colorId && v.sizeId === sizeId
  );
  if (exact) return exact.isAvailable && exact.stock > 0;
  return product.variants.some(
    (v) => v.sizeId === sizeId && v.isAvailable && v.stock > 0
  );
}

function getSizeStockForColor(
  product: Product,
  colorId: string | null,
  sizeId: string
): number {
  if (colorId) {
    const exact = product.variants.find(
      (v) => v.colorId === colorId && v.sizeId === sizeId
    );
    if (exact) return exact.stock;
  }
  return product.variants
    .filter((v) => v.sizeId === sizeId && v.isAvailable)
    .reduce((sum, v) => sum + Math.max(0, v.stock), 0);
}

/* -------------------------------------------------------------------------- */
/*                     Carte d'habit suspendu (avec détachement)              */
/* -------------------------------------------------------------------------- */

interface HangingGarmentCardProps {
  product: Product;
  index: number;
  variant: "stage" | "grid";
  reducedMotion: boolean;
  onSelect: (product: Product) => void;
  onHoverChange?: (hovering: boolean) => void;
  shouldSuppressClick?: () => boolean;
}

function HangingGarmentCard({
  product,
  index,
  variant,
  reducedMotion,
  onSelect,
  onHoverChange,
  shouldSuppressClick,
}: HangingGarmentCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({
    rx: 0,
    ry: 0,
  });

  const primaryImg = getPrimaryImageUrl(product);
  const cutout = isCutoutImage(primaryImg);
  const isStage = variant === "stage";

  const handlePointerEnter = () => {
    setIsHovered(true);
    onHoverChange?.(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType !== "mouse") return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 8, ry: px * 11 });
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    setTilt({ rx: 0, ry: 0 });
    onHoverChange?.(false);
  };

  const handleClick = (e: ReactMouseEvent<HTMLButtonElement>) => {
    if (shouldSuppressClick?.()) {
      e.preventDefault();
      return;
    }
    onSelect(product);
  };

  const detachedTransform =
    isHovered && !reducedMotion
      ? `perspective(950px) translate3d(0, ${isStage ? "-18px" : "-10px"}, 36px) scale(${isStage ? 1.075 : 1.035}) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`
      : isHovered && reducedMotion
        ? "translate3d(0, -4px, 0)"
        : "perspective(950px) translate3d(0, 0, 0) scale(1) rotateX(0deg) rotateY(0deg)";

  const visibleSizes = product.sizes.slice(0, 6);

  return (
    <div
      ref={cardRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "relative flex flex-col items-center",
        isStage
          ? "w-[232px] shrink-0 snap-center pt-10 sm:w-[258px] lg:w-[276px]"
          : "w-full",
        isHovered ? "z-30" : "z-10"
      )}
    >
      {/* Crochet / pince métallique bleu nuit + accent camel */}
      {isStage && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 flex -translate-x-1/2 flex-col items-center"
        >
          <span
            className={cn(
              "h-2.5 w-3.5 rounded-t-[2px] border border-[#0F1A2B] bg-[#1E408A] shadow-sm transition-transform duration-300",
              isHovered && !reducedMotion ? "-translate-y-0.5 scale-105" : ""
            )}
          />
          <span
            className={cn(
              "w-[1.5px] bg-[#0F1A2B]/80 transition-all duration-300 ease-[var(--ease-wearhouse)]",
              isHovered && !reducedMotion ? "h-3 opacity-30" : "h-6 opacity-90"
            )}
          />
          <span
            className={cn(
              "flex h-2 w-8 items-center justify-between rounded-[1px] border border-[#0F1A2B] bg-[#A67B52] px-1 transition-all duration-300 ease-[var(--ease-wearhouse)]",
              isHovered && !reducedMotion
                ? "-translate-y-1.5 opacity-35"
                : "opacity-100"
            )}
          >
            <span className="h-[2px] w-1 bg-[#0F1A2B]" />
            <span className="h-[2px] w-1 bg-[#0F1A2B]" />
          </span>
        </div>
      )}

      {/* Carte détachable */}
      <button
        type="button"
        onClick={handleClick}
        aria-label={`Détacher et manipuler ${product.name} en 3D`}
        style={{
          transform: detachedTransform,
          transformStyle: "preserve-3d",
          boxShadow: isHovered
            ? "0 28px 54px -20px rgba(15, 26, 43, 0.36), 0 8px 20px -8px rgba(30, 64, 138, 0.25)"
            : "0 12px 28px -18px rgba(15, 26, 43, 0.2)",
        }}
        className={cn(
          "group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-sm border bg-white text-left transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-wearhouse)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E408A] focus-visible:ring-offset-2",
          isHovered ? "border-[#1E408A]" : "border-[#E2E7EE]"
        )}
      >
        {/* Fond gris perle #EBEEF3 + object-contain pour les cutouts */}
        <div
          className={cn(
            "relative aspect-[4/4.6] w-full overflow-hidden bg-[#EBEEF3]",
            cutout ? "p-4 sm:p-5" : ""
          )}
        >
          <div className="relative h-full w-full">
            <Image
              src={primaryImg}
              alt={product.name}
              fill
              sizes={
                isStage
                  ? "(max-width: 640px) 232px, 276px"
                  : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              }
              priority={index < 4}
              draggable={false}
              className={cn(
                "select-none transition-transform duration-500 ease-[var(--ease-wearhouse)]",
                cutout ? "object-contain" : "object-cover",
                isHovered && !reducedMotion ? "scale-[1.06]" : "scale-100"
              )}
            />
          </div>

          {/* Numéro + badge 3D */}
          <div className="pointer-events-none absolute left-2.5 right-2.5 top-2.5 flex items-start justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <span className="rounded-sm border border-[#E2E7EE] bg-white/95 px-1.5 py-0.5 font-sans text-[9.5px] font-bold tabular-nums tracking-[0.12em] text-[#0F1A2B]">
                {String(index + 1).padStart(2, "0")}
              </span>
              {product.badge && (
                <span className="rounded-sm border border-[#E2E7EE] bg-white/95 px-1.5 py-0.5 font-sans text-[9px] font-semibold uppercase tracking-[0.1em] text-[#0F1A2B]">
                  {BADGE_LABELS[product.badge]}
                </span>
              )}
            </div>

            {product.model3d && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-[#0F1A2B] px-1.5 py-0.5 font-sans text-[9px] font-bold uppercase tracking-[0.12em] text-[#F5F7FA]">
                <Box className="h-2.5 w-2.5 text-[#A67B52]" strokeWidth={1.8} />
                3D
              </span>
            )}
          </div>

          {/* Bandeau action révélé au détachement */}
          <div
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-[#0F1A2B]/92 px-3 py-2.5 text-[#F5F7FA] backdrop-blur-sm transition-all duration-300 ease-[var(--ease-wearhouse)]",
              isHovered
                ? "translate-y-0 opacity-100"
                : "translate-y-2 opacity-0"
            )}
          >
            <div className="flex items-center gap-1.5">
              <Rotate3D
                className="h-3.5 w-3.5 text-[#A67B52]"
                strokeWidth={1.8}
              />
              <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-white">
                Détacher &amp; Manipuler en 3D
              </span>
            </div>

            {visibleSizes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {visibleSizes.map((size) => {
                  const available = isSizeAvailableForColor(
                    product,
                    null,
                    size.id
                  );
                  return (
                    <span
                      key={size.id}
                      className={cn(
                        "inline-flex min-w-[22px] items-center justify-center rounded-[2px] border px-1 py-0.5 font-sans text-[9px] font-semibold uppercase",
                        available
                          ? "border-white/35 text-white"
                          : "border-white/15 text-white/35 line-through"
                      )}
                    >
                      {size.code}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Cartouche produit */}
        <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-sans text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#4B5668]">
                {SILHOUETTE_LABELS[product.silhouette]}
              </span>
              <span className="shrink-0 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[13px] font-bold tabular-nums text-[#1E408A]">
                {formatPrice(product.price, product.currency)}
              </span>
            </div>
            <h3 className="mt-1 line-clamp-1 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[0.98rem] font-semibold leading-snug text-[#0F1A2B]">
              {product.name}
            </h3>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[#E2E7EE]/80 pt-2">
            <div className="flex items-center gap-1">
              {product.colors.slice(0, 4).map((color) => (
                <span
                  key={color.id}
                  title={color.name}
                  style={{ backgroundColor: color.hex }}
                  className="h-2.5 w-2.5 rounded-full border border-[#0F1A2B]/25"
                />
              ))}
            </div>
            <span className="font-sans text-[10px] font-medium text-[#4B5668]">
              {product.sizes.length} tailles
            </span>
          </div>
        </div>
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                  Studio de Visualisation 3D détaché (Modal)                */
/* -------------------------------------------------------------------------- */

interface DetachedStudioModalProps {
  product: Product;
  currentIndex: number;
  totalCount: number;
  settings: StoreSettings;
  reducedMotion: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

function DetachedStudioModal({
  product,
  currentIndex,
  totalCount,
  settings,
  reducedMotion,
  onClose,
  onPrev,
  onNext,
}: DetachedStudioModalProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const addItem = useCartStore((s) => s.addItem);
  const setCartOpen = useCartStore((s) => s.setOpen);
  const toggleWishlist = useWishlistStore((s) => s.toggleItem);
  const isWished = useWishlistStore((s) =>
    s.items.some((i) => i.productId === product.id)
  );

  const defaultColor = useMemo(() => getDefaultColor(product), [product]);
  const [selectedColorId, setSelectedColorId] = useState<string | null>(
    defaultColor?.id ?? null
  );
  // Sélection de taille OBLIGATOIRE initialisée à null !
  const [selectedSizeId, setSelectedSizeId] = useState<string | null>(null);
  const [sizeError, setSizeError] = useState(false);
  const [sizeHighlight, setSizeHighlight] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const sizeSectionRef = useRef<HTMLDivElement>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (inInput) return;
      if (e.key === "ArrowLeft" && totalCount > 1) {
        e.preventDefault();
        onPrev();
      } else if (e.key === "ArrowRight" && totalCount > 1) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, onPrev, onNext, totalCount]);

  const activeColor = useMemo(
    () =>
      product.colors.find((c) => c.id === selectedColorId) ??
      defaultColor ??
      product.colors[0],
    [product.colors, selectedColorId, defaultColor]
  );

  const activeSize = useMemo(
    () =>
      selectedSizeId
        ? product.sizes.find((s) => s.id === selectedSizeId)
        : undefined,
    [product.sizes, selectedSizeId]
  );

  const activeVariant = useMemo(
    () => resolveVariant(product, activeColor?.id ?? null, selectedSizeId),
    [product, activeColor?.id, selectedSizeId]
  );

  const displayPrice = activeVariant?.price ?? product.price;
  const primaryImage = getPrimaryImageUrl(product);
  const liveColorHex =
    activeColor?.hex || product.model3d?.defaultColorHex || "#0F1A2B";
  const activeFabric: FabricType =
    activeColor?.fabricOverride || product.fabricType;

  const isSelectedSizeOutOfStock = Boolean(
    selectedSizeId &&
      (!activeVariant || !activeVariant.isAvailable || activeVariant.stock <= 0)
  );

  const promptChooseSize = () => {
    setSizeError(true);
    setSizeHighlight(true);
    sizeSectionRef.current?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
    const firstBtn = sizeSectionRef.current?.querySelector<HTMLButtonElement>(
      "button[data-size-available='true']"
    );
    firstBtn?.focus();
    window.setTimeout(() => setSizeHighlight(false), 900);
  };

  const handleAddToCart = () => {
    if (!selectedSizeId || !activeSize) {
      promptChooseSize();
      return;
    }
    if (!activeVariant || !activeVariant.isAvailable || activeVariant.stock <= 0) {
      return;
    }

    addItem({
      productId: product.id,
      variantId: activeVariant.id,
      slug: product.slug,
      sku: activeVariant.sku || product.sku,
      name: product.name,
      price: activeVariant.price,
      currency: product.currency,
      quantity: 1,
      colorId: activeColor?.id ?? "",
      colorName: activeColor?.name ?? "Standard",
      colorHex: liveColorHex,
      sizeId: activeSize.id,
      sizeCode: activeSize.code,
      imageUrl: activeVariant.imageUrl || activeColor?.imageUrl || primaryImage,
      fabricType: activeFabric,
      maxStock: activeVariant.stock,
    });

    setAddedFeedback(true);
    setCartOpen(true);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setAddedFeedback(false);
    }, 2200);
  };

  const handleWhatsAppClick = (e: ReactMouseEvent<HTMLAnchorElement>) => {
    if (!selectedSizeId || !activeSize) {
      e.preventDefault();
      promptChooseSize();
    }
  };

  const whatsappUrl = buildWhatsAppProductUrl({
    whatsappNumber: resolveWhatsAppNumber(settings.whatsappNumber),
    productName: product.name,
    sku: activeVariant?.sku || product.sku,
    price: displayPrice,
    currency: product.currency,
    size: activeSize?.code,
    color: activeColor?.name,
    quantity: 1,
    inquiryType: "order",
  });

  const handleToggleWishlist = () => {
    toggleWishlist({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      currency: product.currency,
      imageUrl: primaryImage,
    });
  };

  const wished = mounted && isWished;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Studio 3D — ${product.name}`}
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.24, ease: EASE_OUT }}
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0F1A2B]/78 p-0 backdrop-blur-md sm:p-4 lg:p-6"
    >
      <motion.div
        initial={
          reducedMotion
            ? { opacity: 1 }
            : { opacity: 0, y: 18, scale: 0.98 }
        }
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={
          reducedMotion
            ? { opacity: 0 }
            : { opacity: 0, y: 12, scale: 0.985 }
        }
        transition={{ duration: reducedMotion ? 0 : 0.32, ease: EASE_OUT }}
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-[100dvh] w-full max-w-[1400px] flex-col overflow-hidden rounded-none border-[#E2E7EE] bg-[#F5F7FA] text-[#0F1A2B] shadow-2xl sm:h-[92dvh] sm:rounded-sm sm:border lg:flex-row"
      >
        {/* Gauche (~62%) : Studio 3D souple réel */}
        <div className="relative flex min-h-[42dvh] flex-1 flex-col bg-[#EBEEF3] lg:h-full lg:w-[62%] lg:flex-none">
          {product.model3d ? (
            <StageInspectViewer3D
              model={product.model3d}
              productName={product.name}
              colorHex={liveColorHex}
              fabricType={activeFabric}
              fallbackImageUrl={primaryImage}
              defaultTheme="light"
              defaultMode="rotate"
              compact
              className="aspect-auto h-full w-full rounded-none border-0"
            />
          ) : (
            <div className="relative flex h-full w-full items-center justify-center bg-[#EBEEF3] p-8">
              <div className="relative h-full w-full">
                <Image
                  src={primaryImage}
                  alt={product.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 62vw"
                  className={isCutoutImage(primaryImage) ? "object-contain" : "object-cover"}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la visualisation 3D"
            className="absolute right-3 top-3 z-30 inline-flex h-10 w-10 items-center justify-center rounded-sm border border-[#E2E7EE] bg-white/95 text-[#0F1A2B] shadow-sm transition-colors hover:bg-[#0F1A2B] hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {/* Droite (~38%) : Fiche d'action WhatsApp */}
        <div className="flex min-h-0 flex-1 flex-col border-t border-[#E2E7EE] bg-white lg:h-full lg:w-[38%] lg:flex-none lg:border-l lg:border-t-0">
          {/* Barre navigation */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E2E7EE] px-5 py-3.5 sm:px-6">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrev}
                disabled={totalCount <= 1}
                aria-label="Pièce précédente"
                className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.7} />
              </button>
              <span className="min-w-[68px] text-center font-sans text-[11px] font-semibold tabular-nums tracking-[0.14em] text-[#4B5668]">
                {String(currentIndex + 1).padStart(2, "0")} /{" "}
                {String(totalCount).padStart(2, "0")}
              </span>
              <button
                type="button"
                onClick={onNext}
                disabled={totalCount <= 1}
                aria-label="Pièce suivante"
                className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B] disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.7} />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la scène 3D"
              className="hidden h-9 items-center gap-1.5 rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] px-3 font-sans text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B] hover:bg-[#0F1A2B] hover:text-white lg:inline-flex"
            >
              <span>Fermer</span>
              <X className="h-3.5 w-3.5" strokeWidth={1.8} />
            </button>
          </div>

          {/* Contenu scrollable */}
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-8 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-sm bg-[#0F1A2B] px-2 py-0.5 font-sans text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#F5F7FA]">
                  Wearhouse_229
                </span>
                <span className="rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] px-2 py-0.5 font-sans text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#4B5668]">
                  {SILHOUETTE_LABELS[product.silhouette]}
                </span>
              </div>
              <span className="font-sans text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#4B5668]">
                {activeVariant?.sku || product.sku}
              </span>
            </div>

            <h2 className="mt-3 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.7rem] font-bold leading-tight tracking-[-0.02em] text-[#0F1A2B]">
              {product.name}
            </h2>

            <p className="mt-2 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.6rem] font-bold tabular-nums text-[#1E408A]">
              {formatPrice(displayPrice, product.currency)}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 border-y border-[#E2E7EE] py-3 font-sans text-[12px]">
              <div>
                <span className="block text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#4B5668]">
                  Matière
                </span>
                <span className="font-semibold text-[#0F1A2B]">
                  {FABRIC_LABELS[activeFabric]}
                </span>
              </div>
              <div>
                <span className="block text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#4B5668]">
                  Coupe
                </span>
                <span className="font-semibold text-[#0F1A2B]">
                  {FIT_LABELS[product.fit]}
                </span>
              </div>
            </div>

            <p className="mt-3.5 font-sans text-[13.5px] leading-relaxed text-[#4B5668]">
              {product.shortDescription}
            </p>

            {/* Couleur */}
            {product.colors.length > 0 && (
              <div className="mt-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#4B5668]">
                    Coloris
                  </span>
                  <span className="font-sans text-[12px] font-semibold text-[#0F1A2B]">
                    {activeColor?.name}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {product.colors.map((color) => {
                    const selected = activeColor?.id === color.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => {
                          setSelectedColorId(color.id);
                          setAddedFeedback(false);
                        }}
                        aria-label={`Choisir la couleur ${color.name}`}
                        aria-pressed={selected}
                        title={color.name}
                        className={cn(
                          "relative flex h-9 w-9 items-center justify-center rounded-full border transition-all",
                          selected
                            ? "border-[#1E408A] ring-2 ring-[#1E408A]/35 ring-offset-2"
                            : "border-[#E2E7EE] hover:border-[#0F1A2B]"
                        )}
                      >
                        <span
                          style={{ backgroundColor: color.hex }}
                          className="h-7 w-7 rounded-full border border-[#0F1A2B]/20"
                        />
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
                "mt-5 rounded-sm border p-3.5 transition-all duration-300",
                sizeHighlight
                  ? "border-[#1E408A] bg-[#1E408A]/8 ring-2 ring-[#1E408A]/35"
                  : sizeError && !selectedSizeId
                    ? "border-[#8C3B32] bg-[#F3E6E4]/65"
                    : "border-[#E2E7EE] bg-[#F5F7FA]"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#0F1A2B]">
                  Taille <span className="text-[#1E408A]">*</span>
                </span>
                <span className="font-sans text-[11px] text-[#4B5668]">
                  {activeSize ? (
                    <>
                      <strong className="font-semibold text-[#0F1A2B]">
                        {activeSize.code}
                      </strong>
                      {activeVariant
                        ? activeVariant.stock > 0
                          ? ` (${activeVariant.stock} dispo)`
                          : " (épuisée)"
                        : ""}
                    </>
                  ) : (
                    "Obligatoire"
                  )}
                </span>
              </div>

              <div
                className="mt-2.5 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6"
                role="radiogroup"
                aria-label="Choisir une taille"
              >
                {product.sizes.map((size) => {
                  const stock = getSizeStockForColor(
                    product,
                    activeColor?.id ?? null,
                    size.id
                  );
                  const available = stock > 0;
                  const selected = selectedSizeId === size.id;
                  return (
                    <button
                      key={size.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-size-available={available ? "true" : "false"}
                      onClick={() => {
                        setSelectedSizeId(size.id);
                        setSizeError(false);
                        setAddedFeedback(false);
                      }}
                      className={cn(
                        "flex h-11 items-center justify-center rounded-sm border font-sans text-[11.5px] font-semibold uppercase transition-all",
                        selected
                          ? "border-[#0F1A2B] bg-[#0F1A2B] text-white"
                          : available
                            ? "border-[#E2E7EE] bg-white text-[#0F1A2B] hover:border-[#0F1A2B]"
                            : "border-[#E2E7EE]/70 bg-white/60 text-[#4B5668]/40 line-through"
                      )}
                    >
                      {size.code}
                    </button>
                  );
                })}
              </div>

              {sizeError && !selectedSizeId && (
                <p
                  role="alert"
                  className="mt-2 font-sans text-[11.5px] font-semibold text-[#8C3B32]"
                >
                  Sélectionnez votre taille avant de commander sur WhatsApp.
                </p>
              )}
            </div>

            {/* Boutons principaux */}
            <div className="mt-5 space-y-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleWhatsAppClick}
                className={cn(
                  "flex h-12 w-full items-center justify-center gap-2 rounded-sm px-5 font-sans text-[11.5px] font-semibold uppercase tracking-[0.13em] text-white transition-colors",
                  isSelectedSizeOutOfStock
                    ? "pointer-events-none bg-[#4B5668]/50"
                    : "bg-[#167A56] hover:bg-[#116144]"
                )}
              >
                <MessageCircle className="h-4 w-4" strokeWidth={1.8} />
                <span>
                  {isSelectedSizeOutOfStock
                    ? "Rupture pour cette taille"
                    : !selectedSizeId
                      ? "Choisir une taille (WhatsApp)"
                      : "Commander sur WhatsApp"}
                </span>
              </a>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isSelectedSizeOutOfStock}
                className={cn(
                  "flex h-11 w-full items-center justify-center gap-2 rounded-sm border font-sans text-[11.5px] font-semibold uppercase tracking-[0.13em] transition-colors",
                  isSelectedSizeOutOfStock
                    ? "cursor-not-allowed border-[#E2E7EE] bg-[#EBEEF3] text-[#4B5668]"
                    : addedFeedback
                      ? "border-[#167A56] bg-[#167A56] text-white"
                      : !selectedSizeId
                        ? "border-[#1E408A] bg-white text-[#1E408A] hover:bg-[#1E408A] hover:text-white"
                        : "border-[#0F1A2B] bg-[#0F1A2B] text-white hover:bg-[#1E408A] hover:border-[#1E408A]"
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
            </div>

            {/* Liens secondaires */}
            <div className="mt-4 flex items-center gap-2 border-t border-[#E2E7EE] pt-4">
              <Link
                href={ROUTES.productDetail(product.slug)}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] px-4 font-sans text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B]"
              >
                <span>Voir la fiche complète</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
              </Link>
              <button
                type="button"
                onClick={handleToggleWishlist}
                aria-label={
                  wished ? "Retirer des favoris" : "Ajouter aux favoris"
                }
                aria-pressed={wished}
                className={cn(
                  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border transition-colors",
                  wished
                    ? "border-[#1E408A] bg-[#1E408A] text-white"
                    : "border-[#E2E7EE] bg-[#F5F7FA] text-[#0F1A2B] hover:border-[#0F1A2B]"
                )}
              >
                <Heart
                  className="h-4 w-4"
                  strokeWidth={1.8}
                  fill={wished ? "currentColor" : "none"}
                />
              </button>
            </div>

            <p className="mt-3 text-center font-sans text-[11px] text-[#4B5668]">
              Wearhouse_229 · Cotonou, Bénin · WhatsApp <strong className="text-[#0F1A2B]">+229 99 99 91 01</strong>
            </p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                       Composant principal : La Scène 3D                    */
/* -------------------------------------------------------------------------- */

export function ShowroomStageClient({
  products,
  categories,
  settings,
}: ShowroomStageClientProps) {
  const prefersReducedMotion = useReducedMotion() ?? false;

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedFabric, setSelectedFabric] = useState<string>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("stage");
  const [pointerGlideEnabled, setPointerGlideEnabled] = useState(true);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null
  );
  const [scrollProgress, setScrollProgress] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const stageRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const pointerVelocityRef = useRef(0);
  const targetVelocityRef = useRef(0);
  const isHoveringCardRef = useRef(false);
  const isPointerDownRef = useRef(false);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartScrollRef = useRef(0);
  const lastDragMovedRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const availableFabrics = useMemo(() => {
    const set = new Set<FabricType>();
    for (const p of products) set.add(p.fabricType);
    return Array.from(set);
  }, [products]);

  const activeCategories = useMemo(() => {
    const slugsWithProducts = new Set(products.map((p) => p.categorySlug));
    return categories
      .filter((c) => c.isActive && slugsWithProducts.has(c.slug))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== "all" && p.categorySlug !== selectedCategory) {
        return false;
      }
      if (selectedFabric !== "all" && p.fabricType !== selectedFabric) {
        return false;
      }
      if (q) {
        const hay = [
          p.name,
          p.sku,
          p.shortDescription,
          FABRIC_LABELS[p.fabricType],
          SILHOUETTE_LABELS[p.silhouette],
          p.categorySlug,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, query, selectedCategory, selectedFabric]);

  const silhouetteCount = useMemo(
    () => new Set(filteredProducts.map((p) => p.silhouette)).size,
    [filteredProducts]
  );

  const selectedIndex = useMemo(() => {
    if (!selectedProductId) return -1;
    return filteredProducts.findIndex((p) => p.id === selectedProductId);
  }, [filteredProducts, selectedProductId]);

  const selectedProduct =
    selectedIndex >= 0 ? filteredProducts[selectedIndex] : null;

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const current = el.scrollLeft;
    setScrollProgress(
      maxScroll > 0 ? Math.min(1, Math.max(0, current / maxScroll)) : 0
    );
    setCanScrollLeft(current > 4);
    setCanScrollRight(maxScroll - current > 4);
  }, []);

  useEffect(() => {
    const id = window.requestAnimationFrame(updateScrollState);
    window.addEventListener("resize", updateScrollState);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [filteredProducts.length, viewMode, updateScrollState]);

  useEffect(() => {
    if (
      viewMode !== "stage" ||
      !pointerGlideEnabled ||
      prefersReducedMotion ||
      selectedProduct
    ) {
      targetVelocityRef.current = 0;
      pointerVelocityRef.current = 0;
      return;
    }

    const tick = (ts: number) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dt = Math.min((ts - lastTsRef.current) / 1000, 0.05);
      lastTsRef.current = ts;

      const el = scrollerRef.current;
      if (el && !isDraggingRef.current && !isPointerDownRef.current) {
        const desired = targetVelocityRef.current;
        const smoothing = 1 - Math.exp(-dt * 8);
        pointerVelocityRef.current +=
          (desired - pointerVelocityRef.current) * smoothing;

        if (Math.abs(pointerVelocityRef.current) > 1.5) {
          const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
          const next = Math.min(
            maxScroll,
            Math.max(0, el.scrollLeft + pointerVelocityRef.current * dt)
          );
          if (next !== el.scrollLeft) el.scrollLeft = next;
        }
      }
      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    lastTsRef.current = null;
    rafIdRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafIdRef.current !== null) window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    };
  }, [viewMode, pointerGlideEnabled, prefersReducedMotion, selectedProduct]);

  useEffect(() => {
    if (viewMode !== "stage" || selectedProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT"
      ) {
        return;
      }
      const el = scrollerRef.current;
      if (!el) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        el.scrollBy({
          left: Math.round(el.clientWidth * 0.55),
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        el.scrollBy({
          left: -Math.round(el.clientWidth * 0.55),
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, selectedProduct, prefersReducedMotion]);

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (
      viewMode !== "stage" ||
      !pointerGlideEnabled ||
      prefersReducedMotion ||
      e.pointerType !== "mouse" ||
      isPointerDownRef.current ||
      selectedProduct
    ) {
      targetVelocityRef.current = 0;
      return;
    }

    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const x = (e.clientX - rect.left) / rect.width;
    const edgeZone = 0.2;
    const maxSpeed = isHoveringCardRef.current ? 180 : 460;

    if (x < edgeZone) {
      targetVelocityRef.current =
        -maxSpeed * Math.pow((edgeZone - x) / edgeZone, 1.35);
    } else if (x > 1 - edgeZone) {
      targetVelocityRef.current =
        maxSpeed * Math.pow((x - (1 - edgeZone)) / edgeZone, 1.35);
    } else {
      targetVelocityRef.current = 0;
    }
  };

  const handleScrollerPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    isPointerDownRef.current = true;
    isDraggingRef.current = false;
    lastDragMovedRef.current = false;
    dragStartXRef.current = e.clientX;
    dragStartScrollRef.current = el.scrollLeft;
    targetVelocityRef.current = 0;
  };

  const handleScrollerPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    const el = scrollerRef.current;
    if (!el) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 6) {
      isDraggingRef.current = true;
      lastDragMovedRef.current = true;
    }
    if (isDraggingRef.current) el.scrollLeft = dragStartScrollRef.current - dx;
  };

  const handleScrollerPointerUp = () => {
    isPointerDownRef.current = false;
    isDraggingRef.current = false;
    window.setTimeout(() => {
      lastDragMovedRef.current = false;
    }, 60);
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (viewMode !== "stage") return;
    const el = scrollerRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= 0) return;
    const atStart = el.scrollLeft <= 1 && e.deltaY < 0;
    const atEnd = el.scrollLeft >= maxScroll - 1 && e.deltaY > 0;
    if (!atStart && !atEnd) {
      e.preventDefault();
      el.scrollLeft += e.deltaY * 1.15;
    }
  };

  const handleScrubChange = (value: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollLeft = value * maxScroll;
  };

  const handleStepScroll = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.round(el.clientWidth * 0.65),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  const resetFilters = () => {
    setQuery("");
    setSelectedCategory("all");
    setSelectedFabric("all");
    if (scrollerRef.current) scrollerRef.current.scrollTo({ left: 0, behavior: "auto" });
  };

  const handleSelectProduct = useCallback((product: Product) => {
    targetVelocityRef.current = 0;
    setSelectedProductId(product.id);
  }, []);

  const handlePrevModal = useCallback(() => {
    if (filteredProducts.length <= 1) return;
    const nextIdx =
      selectedIndex <= 0 ? filteredProducts.length - 1 : selectedIndex - 1;
    setSelectedProductId(filteredProducts[nextIdx].id);
  }, [filteredProducts, selectedIndex]);

  const handleNextModal = useCallback(() => {
    if (filteredProducts.length <= 1) return;
    const nextIdx =
      selectedIndex >= filteredProducts.length - 1 ? 0 : selectedIndex + 1;
    setSelectedProductId(filteredProducts[nextIdx].id);
  }, [filteredProducts, selectedIndex]);

  const estimatedVisibleIndex = Math.min(
    filteredProducts.length,
    Math.max(
      1,
      Math.round(scrollProgress * Math.max(0, filteredProducts.length - 1)) + 1
    )
  );

  return (
    <div className="min-h-[calc(100dvh-76px)] bg-[#F5F7FA] text-[#0F1A2B]">
      {/* En-tête bleu marine compact */}
      <section className="border-b border-[#1E408A]/20 bg-[#0F1A2B] text-[#F5F7FA]">
        <div className="mv-container py-6 sm:py-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-1.5">
              <p className="font-sans text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#A67B52]">
                Wearhouse_229 · Galerie 3D suspendue
              </p>
              <h1 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(1.85rem,3.6vw,2.75rem)] font-bold leading-[1.06] tracking-[-0.025em] text-white">
                La Scène — Visualisation 3D
              </h1>
              <p className="font-sans text-[12.5px] text-[#F5F7FA]/76">
                <strong className="font-semibold text-white">
                  {filteredProducts.length}
                </strong>{" "}
                {filteredProducts.length > 1 ? "vraies pièces" : "vraie pièce"} ·{" "}
                {silhouetteCount} {silhouetteCount > 1 ? "silhouettes" : "silhouette"} ·{" "}
                T-shirts <strong className="text-white">4 000 FCFA</strong> · Pantalons{" "}
                <strong className="text-white">7 000 FCFA</strong>
              </p>
            </div>

            {/* Barre outils */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1 sm:w-[220px] sm:flex-none">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#4B5668]"
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (scrollerRef.current) scrollerRef.current.scrollLeft = 0;
                  }}
                  placeholder="Rechercher…"
                  aria-label="Rechercher sur la scène 3D"
                  className="h-10 w-full rounded-sm border border-white/15 bg-white pl-9 pr-8 font-sans text-[12.5px] text-[#0F1A2B] placeholder:text-[#4B5668]/70 focus:border-[#A67B52] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Effacer"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#4B5668] hover:text-[#0F1A2B]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {availableFabrics.length > 1 && (
                <select
                  value={selectedFabric}
                  onChange={(e) => {
                    setSelectedFabric(e.target.value);
                    if (scrollerRef.current) scrollerRef.current.scrollLeft = 0;
                  }}
                  aria-label="Filtrer par matière"
                  className="h-10 rounded-sm border border-white/15 bg-white px-3 font-sans text-[11.5px] font-semibold text-[#0F1A2B] focus:border-[#A67B52] focus:outline-none"
                >
                  <option value="all">Toutes matières</option>
                  {availableFabrics.map((fabric) => (
                    <option key={fabric} value={fabric}>
                      {FABRIC_LABELS[fabric]}
                    </option>
                  ))}
                </select>
              )}

              {viewMode === "stage" && !prefersReducedMotion && (
                <button
                  type="button"
                  onClick={() => setPointerGlideEnabled((v) => !v)}
                  aria-pressed={pointerGlideEnabled}
                  className={cn(
                    "hidden h-10 items-center gap-1.5 rounded-sm border px-3 font-sans text-[10.5px] font-semibold uppercase tracking-[0.11em] transition-colors md:inline-flex",
                    pointerGlideEnabled
                      ? "border-[#A67B52] bg-[#A67B52]/20 text-white"
                      : "border-white/20 bg-white/5 text-[#F5F7FA]/75 hover:border-white"
                  )}
                >
                  {pointerGlideEnabled ? (
                    <MousePointer2 className="h-3.5 w-3.5 text-[#E6C9A8]" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" />
                  )}
                  <span>
                    Glissement : {pointerGlideEnabled ? "Actif" : "Pause"}
                  </span>
                </button>
              )}

              <div
                className="inline-flex h-10 rounded-sm border border-white/20 bg-white/10 p-0.5"
                role="group"
                aria-label="Mode d'affichage"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("stage")}
                  aria-pressed={viewMode === "stage"}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[2px] px-3 font-sans text-[10.5px] font-semibold uppercase tracking-[0.12em] transition-colors",
                    viewMode === "stage"
                      ? "bg-[#1E408A] text-white"
                      : "text-[#F5F7FA]/75 hover:text-white"
                  )}
                >
                  <GalleryHorizontal className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Scène</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-pressed={viewMode === "grid"}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[2px] px-3 font-sans text-[10.5px] font-semibold uppercase tracking-[0.12em] transition-colors",
                    viewMode === "grid"
                      ? "bg-[#1E408A] text-white"
                      : "text-[#F5F7FA]/75 hover:text-white"
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Grille</span>
                </button>
              </div>
            </div>
          </div>

          {/* Onglets catégories */}
          <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all");
                if (scrollerRef.current) scrollerRef.current.scrollLeft = 0;
              }}
              aria-pressed={selectedCategory === "all"}
              className={cn(
                "shrink-0 rounded-sm border px-3.5 py-2 font-sans text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors",
                selectedCategory === "all"
                  ? "border-white bg-white text-[#0F1A2B]"
                  : "border-white/20 bg-white/5 text-[#F5F7FA]/80 hover:border-white"
              )}
            >
              Toutes ({products.length})
            </button>
            {activeCategories.map((cat) => {
              const count = products.filter(
                (p) => p.categorySlug === cat.slug
              ).length;
              const isActive = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    if (scrollerRef.current) scrollerRef.current.scrollLeft = 0;
                  }}
                  aria-pressed={isActive}
                  className={cn(
                    "shrink-0 rounded-sm border px-3.5 py-2 font-sans text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors",
                    isActive
                      ? "border-white bg-white text-[#0F1A2B]"
                      : "border-white/20 bg-white/5 text-[#F5F7FA]/80 hover:border-white"
                  )}
                >
                  {cat.name} ({count})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {filteredProducts.length === 0 ? (
        <section className="mv-container py-24 text-center">
          <h2 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.9rem] font-bold text-[#0F1A2B]">
            Aucune pièce trouvée
          </h2>
          <p className="mx-auto mt-2 max-w-md font-sans text-[14px] text-[#4B5668]">
            Réinitialisez les filtres pour afficher l’ensemble du drop Wearhouse_229.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-6 inline-flex h-11 items-center justify-center rounded-sm bg-[#0F1A2B] px-6 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#1E408A]"
          >
            Afficher tout ({products.length})
          </button>
        </section>
      ) : viewMode === "stage" ? (
        <section
          ref={stageRef}
          onPointerMove={handleStagePointerMove}
          onPointerLeave={() => {
            targetVelocityRef.current = 0;
          }}
          aria-label="Scène horizontale interactive Wearhouse_229"
          className="relative overflow-hidden border-b border-[#E2E7EE] bg-[#F5F7FA]"
        >
          {/* Grille béton claire très discrète */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(15,26,43,0.035) 1px, transparent 1px)",
              backgroundSize: "120px 100%",
            }}
          />

          {/* Tringle architecturale bleu marine / acier */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[46px] z-20 flex items-center"
          >
            <div className="h-3 w-3 shrink-0 bg-[#0F1A2B]" />
            <div className="relative h-[6px] flex-1 bg-gradient-to-b from-[#2B3D5B] via-[#0F1A2B] to-[#0A1220] shadow-[0_3px_10px_rgba(15,26,43,0.22)]" />
            <div className="h-3 w-3 shrink-0 bg-[#0F1A2B]" />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-10 top-0 z-10 h-[46px] w-[2px] bg-[#0F1A2B]/40 sm:left-24"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-10 top-0 z-10 h-[46px] w-[2px] bg-[#0F1A2B]/40 sm:right-24"
          />

          <button
            type="button"
            onClick={() => handleStepScroll(-1)}
            disabled={!canScrollLeft}
            aria-label="Défiler vers la gauche"
            className="absolute left-3 top-1/2 z-40 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-sm border border-[#E2E7EE] bg-white/95 text-[#0F1A2B] shadow-md transition-all hover:border-[#0F1A2B] hover:bg-[#0F1A2B] hover:text-white disabled:pointer-events-none disabled:opacity-0 md:inline-flex"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={() => handleStepScroll(1)}
            disabled={!canScrollRight}
            aria-label="Défiler vers la droite"
            className="absolute right-3 top-1/2 z-40 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-sm border border-[#E2E7EE] bg-white/95 text-[#0F1A2B] shadow-md transition-all hover:border-[#0F1A2B] hover:bg-[#0F1A2B] hover:text-white disabled:pointer-events-none disabled:opacity-0 md:inline-flex"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={1.7} />
          </button>

          <div
            ref={scrollerRef}
            onScroll={updateScrollState}
            onWheel={handleWheel}
            onPointerDown={handleScrollerPointerDown}
            onPointerMove={handleScrollerPointerMove}
            onPointerUp={handleScrollerPointerUp}
            onPointerCancel={handleScrollerPointerUp}
            onPointerLeave={handleScrollerPointerUp}
            className="flex cursor-grab snap-x snap-mandatory gap-5 overflow-x-auto px-6 pb-14 pt-[46px] active:cursor-grabbing sm:gap-7 sm:px-14 md:snap-none md:px-20 lg:gap-8 lg:pb-16 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {filteredProducts.map((product, idx) => (
              <HangingGarmentCard
                key={product.id}
                product={product}
                index={idx}
                variant="stage"
                reducedMotion={prefersReducedMotion}
                onSelect={handleSelectProduct}
                onHoverChange={(hovering) => {
                  isHoveringCardRef.current = hovering;
                }}
                shouldSuppressClick={() => lastDragMovedRef.current}
              />
            ))}
          </div>

          {/* Barre de progression */}
          <div className="border-t border-[#E2E7EE] bg-white">
            <div className="mv-container flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <div className="flex items-center gap-3 font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4B5668]">
                <span className="tabular-nums text-[#0F1A2B]">
                  {String(estimatedVisibleIndex).padStart(2, "0")} /{" "}
                  {String(filteredProducts.length).padStart(2, "0")}
                </span>
                <span className="hidden h-3 w-px bg-[#E2E7EE] sm:inline-block" />
                <span className="hidden text-[10.5px] font-medium normal-case tracking-normal sm:inline">
                  Survolez pour détacher · Cliquez pour tourner, bouger &amp; secouer en 3D
                </span>
              </div>

              <div className="flex flex-1 items-center gap-3 sm:max-w-lg">
                <button
                  type="button"
                  onClick={() => handleStepScroll(-1)}
                  disabled={!canScrollLeft}
                  aria-label="Reculer"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] text-[#0F1A2B] disabled:opacity-35 md:hidden"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.002}
                  value={scrollProgress}
                  onChange={(e) => handleScrubChange(Number(e.target.value))}
                  aria-label="Position sur la tringle"
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#E2E7EE] accent-[#1E408A]"
                />
                <button
                  type="button"
                  onClick={() => handleStepScroll(1)}
                  disabled={!canScrollRight}
                  aria-label="Avancer"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] text-[#0F1A2B] disabled:opacity-35 md:hidden"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section
          aria-label="Grille panoramique Wearhouse_229"
          className="mv-container py-10 lg:py-14"
        >
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
            {filteredProducts.map((product, idx) => (
              <HangingGarmentCard
                key={product.id}
                product={product}
                index={idx}
                variant="grid"
                reducedMotion={prefersReducedMotion}
                onSelect={handleSelectProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* Bandeau WhatsApp rapide */}
      <section className="border-t border-[#E2E7EE] bg-white">
        <div className="mv-container flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1E408A]">
              Commande rapide sans compte
            </p>
            <p className="mt-0.5 font-sans text-[13.5px] text-[#4B5668]">
              Ajoutez plusieurs habits au panier ou commandez directement votre taille sur <strong className="text-[#0F1A2B]">WhatsApp (+229 99 99 91 01)</strong>.
            </p>
          </div>
          <Link
            href={ROUTES.boutique}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] px-5 font-sans text-[11px] font-semibold uppercase tracking-[0.13em] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B]"
          >
            <span>Catalogue boutique</span>
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
          </Link>
        </div>
      </section>

      <AnimatePresence>
        {selectedProduct && (
          <DetachedStudioModal
            key={selectedProduct.id}
            product={selectedProduct}
            currentIndex={selectedIndex}
            totalCount={filteredProducts.length}
            settings={settings}
            reducedMotion={prefersReducedMotion}
            onClose={() => setSelectedProductId(null)}
            onPrev={handlePrevModal}
            onNext={handleNextModal}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
