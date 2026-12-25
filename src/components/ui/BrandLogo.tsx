import type { HTMLAttributes } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export interface BrandLogoProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Variante visuelle du logo officiel WEARHOUSE 229 :
   * - "dark" : encre prune officielle sur fonds clairs (#F5F7FA, #FFFFFF, #EBEEF3).
   * - "light" : version claire inversée sur fonds sombres (#0F1A2B, footer, panneau login).
   * - "compact" : cintre officiel seul (sidebar admin réduite, icônes carrées).
   */
  variant?: "dark" | "light" | "compact";
  /** Indique la polarité lorsque `variant="compact"` est utilisé. */
  tone?: "dark" | "light";
  /** Taille globale du logo. */
  size?: "sm" | "md" | "lg";
  /**
   * Disposition :
   * - "horizontal" : cintre + lettrage officiel côte à côte (en-têtes & barres compactes).
   * - "stacked" : logo officiel exact empilé (pied de page, écran de connexion, grandes zones).
   */
  layout?: "horizontal" | "stacked";
  /** Conserve la compatibilité ascendante des appels existants. */
  showSubtitle?: boolean;
}

const hangerHeightClasses = {
  sm: "h-[26px] w-auto",
  md: "h-[34px] w-auto",
  lg: "h-[44px] w-auto",
} as const;

const wordmarkHeightClasses = {
  sm: "h-[16px] w-auto",
  md: "h-[21px] w-auto",
  lg: "h-[27px] w-auto",
} as const;

const stackedHeightClasses = {
  sm: "h-[58px] w-auto",
  md: "h-[92px] w-auto",
  lg: "h-[124px] w-auto",
} as const;

const compactHeightClasses = {
  sm: "h-[26px] w-auto",
  md: "h-[34px] w-auto",
  lg: "h-[44px] w-auto",
} as const;

export function BrandLogo({
  variant = "dark",
  tone,
  size = "md",
  layout = "horizontal",
  showSubtitle = false,
  className,
  ...props
}: BrandLogoProps) {
  const isCompact = variant === "compact";
  const effectiveTone = tone ?? (variant === "light" ? "light" : "dark");
  const isLight = effectiveTone === "light";

  const fullSrc = isLight
    ? "/images/wearhouse-logo-light.png"
    : "/images/wearhouse-logo.png";
  const hangerSrc = isLight
    ? "/images/wearhouse-hanger-mark-light.png"
    : "/images/wearhouse-hanger-mark.png";
  const wordmarkSrc = isLight
    ? "/images/wearhouse-wordmark-light.png"
    : "/images/wearhouse-wordmark.png";

  return (
    <div
      className={cn(
        "group/logo inline-flex shrink-0 select-none items-center whitespace-nowrap",
        layout === "stacked" && !isCompact && "flex-col items-start gap-2",
        isLight ? "text-ivory" : "text-obsidian",
        className
      )}
      aria-label="WEARHOUSE 229"
      {...props}
    >
      {isCompact ? (
        <Image
          src={hangerSrc}
          alt="WEARHOUSE 229"
          width={331}
          height={199}
          priority
          unoptimized
          className={cn(
            "object-contain transition-transform duration-300 ease-[var(--ease-wearhouse)] group-hover/logo:scale-[1.04]",
            compactHeightClasses[size]
          )}
        />
      ) : layout === "stacked" ? (
        <>
          <Image
            src={fullSrc}
            alt="WEARHOUSE 229"
            width={454}
            height={303}
            priority
            unoptimized
            className={cn(
              "object-contain transition-opacity duration-300 ease-[var(--ease-wearhouse)] group-hover/logo:opacity-90",
              stackedHeightClasses[size]
            )}
          />
          {showSubtitle && (
            <span
              className={cn(
                "font-sans text-[9.5px] font-semibold uppercase tracking-[0.26em]",
                isLight ? "text-ivory/65" : "text-taupe"
              )}
            >
              Cotonou · Vintage
            </span>
          )}
        </>
      ) : (
        <span className="inline-flex items-center gap-2 sm:gap-2.5">
          <Image
            src={hangerSrc}
            alt=""
            width={331}
            height={199}
            priority
            unoptimized
            aria-hidden="true"
            className={cn(
              "object-contain transition-transform duration-300 ease-[var(--ease-wearhouse)] group-hover/logo:scale-[1.04]",
              hangerHeightClasses[size]
            )}
          />
          <Image
            src={wordmarkSrc}
            alt="WEARHOUSE 229"
            width={450}
            height={52}
            priority
            unoptimized
            className={cn("object-contain", wordmarkHeightClasses[size])}
          />
        </span>
      )}
    </div>
  );
}
