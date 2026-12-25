import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  /** Utilise une teinte sombre minérale (idéal pour le studio 3D mode nuit). */
  dark?: boolean;
}

export function Skeleton({ dark = false, className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "rounded-none",
        dark ? "mv-skeleton-dark" : "mv-skeleton",
        className
      )}
      {...props}
    />
  );
}

/**
 * Squelette raffiné pour une carte produit du catalogue (ratio 3:4).
 */
export function ProductCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Chargement de la pièce"
      className={cn("flex flex-col gap-3", className)}
    >
      <Skeleton className="aspect-[3/4] w-full" />
      <div className="flex items-start justify-between gap-4 pt-0.5">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-2.5 w-16" />
          <Skeleton className="h-4 w-3/4" />
        </div>
        <Skeleton className="h-4 w-14 shrink-0" />
      </div>
      <div className="flex items-center gap-1.5">
        <Skeleton className="h-2.5 w-2.5 rounded-full" />
        <Skeleton className="h-2.5 w-2.5 rounded-full" />
        <Skeleton className="h-2.5 w-2.5 rounded-full" />
      </div>
      <span className="sr-only">Chargement...</span>
    </div>
  );
}

/**
 * Squelette minéral pour le studio 3D pendant l'initialisation WebGL.
 */
export function Studio3DSkeleton({
  dark = false,
  label = "Préparation du studio 3D",
  className,
}: {
  dark?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn(
        "relative flex h-full min-h-[420px] w-full flex-col items-center justify-center overflow-hidden border",
        dark
          ? "border-alabaster/10 bg-studio-dark text-alabaster"
          : "border-border bg-studio text-obsidian",
        className
      )}
    >
      {/* Silhouette géométrique centrale discrète */}
      <div className="flex flex-col items-center gap-5 px-6 text-center">
        <div
          className={cn(
            "relative flex h-24 w-24 items-center justify-center border",
            dark ? "border-alabaster/15" : "border-obsidian/12"
          )}
        >
          <span
            className="absolute right-0 top-0 h-3 w-3 border-r border-t border-brass"
            aria-hidden="true"
          />
          <span
            className="absolute bottom-0 left-0 h-3 w-3 border-b border-l border-brass"
            aria-hidden="true"
          />
          <div
            className={cn(
              "h-10 w-10 rotate-45 border",
              dark ? "border-brass/45" : "border-brass/60"
            )}
            aria-hidden="true"
          />
        </div>

        <div className="space-y-2">
          <p
            className={cn(
              "font-serif text-lg tracking-[0.06em]",
              dark ? "text-alabaster/90" : "text-obsidian/90"
            )}
          >
            {label}
          </p>
          <p
            className={cn(
              "font-sans text-[10px] uppercase tracking-[0.22em]",
              dark ? "text-alabaster/50" : "text-taupe"
            )}
          >
            Calibration des matières &amp; lumières
          </p>
        </div>

        {/* Fine barre de progression statique/calme */}
        <div
          className={cn(
            "h-[1px] w-40 overflow-hidden",
            dark ? "bg-alabaster/12" : "bg-obsidian/10"
          )}
        >
          <Skeleton dark={dark} className="h-full w-full" />
        </div>
      </div>

      {/* Repères de contrôle fantômes */}
      <div className="pointer-events-none absolute bottom-5 left-5 right-5 flex items-center justify-between">
        <Skeleton dark={dark} className="h-7 w-28" />
        <Skeleton dark={dark} className="h-7 w-20" />
      </div>
    </div>
  );
}

/**
 * Squelette pour la vue détaillée d'un produit.
 */
export function ProductDetailSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Chargement de la fiche produit"
      className={cn(
        "grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14",
        className
      )}
    >
      <div className="lg:col-span-7">
        <Skeleton className="aspect-[4/5] w-full" />
      </div>
      <div className="flex flex-col justify-center space-y-6 lg:col-span-5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-10 w-4/5" />
        <Skeleton className="h-6 w-28" />
        <div className="space-y-2.5 pt-2">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-11/12" />
          <Skeleton className="h-3.5 w-3/4" />
        </div>
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-11 w-11" />
          <Skeleton className="h-11 w-11" />
          <Skeleton className="h-11 w-11" />
          <Skeleton className="h-11 w-11" />
        </div>
        <Skeleton className="h-[52px] w-full" />
      </div>
      <span className="sr-only">Chargement...</span>
    </div>
  );
}
