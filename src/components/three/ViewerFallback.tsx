"use client";

import Image from "next/image";
import { Box, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ViewerFallbackProps {
  imageUrl?: string;
  productName: string;
  reason?: string;
  variant?: "light" | "dark";
  onRetry?: () => void;
  className?: string;
}

/**
 * Fallback éditorial transparent lorsque WebGL est indisponible ou qu'un modèle
 * `.glb` ne peut pas être chargé. Affiche la photographie studio du produit
 * sans jamais la présenter comme de la 3D interactive.
 */
export function ViewerFallback({
  imageUrl,
  productName,
  reason,
  variant = "light",
  onRetry,
  className,
}: ViewerFallbackProps) {
  const isDark = variant === "dark";

  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-sm border",
        isDark
          ? "border-stone-800 bg-[#171614] text-stone-100"
          : "border-stone-300/80 bg-[#EAE6DE] text-stone-900",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={productName}
          fill
          sizes="(max-width: 1024px) 100vw, 60vw"
          className="object-cover object-center opacity-90"
        />
      ) : null}

      <div
        className={cn(
          "relative z-10 mx-4 flex max-w-md flex-col items-center gap-3 rounded-sm border px-6 py-5 text-center backdrop-blur-md",
          isDark
            ? "border-stone-700/80 bg-[#171614]/85 text-stone-100"
            : "border-stone-300/90 bg-[#F5F2EC]/88 text-stone-900",
        )}
      >
        <div
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-full border",
            isDark
              ? "border-stone-700 bg-stone-800/80 text-stone-300"
              : "border-stone-300 bg-stone-100 text-stone-700",
          )}
        >
          <Box className="h-4 w-4" strokeWidth={1.5} />
        </div>

        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-stone-500">
            Photographie studio · Vue 3D indisponible
          </p>
          <p className="text-sm font-medium leading-snug">{productName}</p>
          <p
            className={cn(
              "text-xs leading-relaxed",
              isDark ? "text-stone-300" : "text-stone-600",
            )}
          >
            {reason ||
              "L'aperçu 3D interactif n'a pas pu s'afficher sur cet appareil. Vous consultez la photographie studio officielle de la pièce."}
          </p>
        </div>

        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className={cn(
              "mt-1 inline-flex items-center gap-2 rounded-sm border px-3.5 py-2 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors",
              isDark
                ? "border-stone-600 bg-stone-800/80 text-stone-100 hover:border-stone-400"
                : "border-stone-400 bg-white/80 text-stone-900 hover:border-stone-900",
            )}
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
            Réessayer la vue 3D
          </button>
        ) : null}
      </div>
    </div>
  );
}
