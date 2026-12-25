import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface BrandLogoProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Variante visuelle du logotype WEARHOUSE_229 :
   * - "dark" : pour fonds clairs (#F5F7FA, #EBEEF3, #E2E7EE).
   * - "light" : pour fonds sombres (#0F1A2B, bannières navy, footer).
   * - "compact" : emblème étiquette vêtement W uniquement.
   */
  variant?: "dark" | "light" | "compact";
  /** Indique la polarité lorsque `variant="compact"` est utilisé. */
  tone?: "dark" | "light";
  /** Taille globale du logo. */
  size?: "sm" | "md" | "lg";
  /** Affiche la signature secondaire "Cotonou · Vintage". */
  showSubtitle?: boolean;
}

const markSizes = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
} as const;

const wordmarkSizes = {
  sm: "text-[13px] tracking-[0.04em]",
  md: "text-[15.5px] sm:text-[16.5px] tracking-[0.04em]",
  lg: "text-[19.5px] sm:text-[22px] tracking-[0.035em]",
} as const;

const codeBadgeSizes = {
  sm: "text-[11px] px-1.5 py-[2px] tracking-[0.06em]",
  md: "text-[12.5px] px-1.5 py-[2.5px] tracking-[0.07em]",
  lg: "text-[15px] px-2 py-[3px] tracking-[0.07em]",
} as const;

export function BrandLogo({
  variant = "dark",
  tone,
  size = "md",
  showSubtitle = false,
  className,
  ...props
}: BrandLogoProps) {
  const isCompact = variant === "compact";
  const effectiveTone = tone ?? (variant === "light" ? "light" : "dark");
  const isLight = effectiveTone === "light";

  // Polarité inversée : étiquette tissée navy sur fond clair, ivoire sur fond sombre
  const tagFill = isLight ? "#F5F7FA" : "#0F1A2B";
  const stitchColor = isLight ? "#0F1A2B" : "#F5F7FA";
  const glyphColor = isLight ? "#0F1A2B" : "#F5F7FA";
  const hangerColor = isLight ? "#1E408A" : "#4E7CE0";
  const eyeletColor = "#A67B52";

  return (
    <div
      className={cn(
        "group/logo inline-flex items-center gap-2.5 select-none whitespace-nowrap",
        isLight ? "text-ivory" : "text-obsidian",
        className
      )}
      aria-label="WEARHOUSE_229"
      {...props}
    >
      {/* Emblème vectoriel pur : étiquette streetwear à pans coupés + œillet camel + cintre/pignon cobalt + W varsity */}
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn(
          "shrink-0 transition-transform duration-300 ease-[var(--ease-wearhouse)] group-hover/logo:scale-[1.03]",
          markSizes[size]
        )}
      >
        {/* Silhouette hang-tag streetwear à pans coupés */}
        <polygon
          points="15.5,2 32.5,2 44.5,14 44.5,41 39.5,46 8.5,46 3.5,41 3.5,14"
          fill={tagFill}
          stroke={tagFill}
          strokeWidth="0.5"
          strokeLinejoin="round"
        />
        {/* Couture intérieure discrète façon étiquette tissée */}
        <polygon
          points="16.5,4.8 31.5,4.8 41.7,15 41.7,39.7 38.2,43.2 9.8,43.2 6.3,39.7 6.3,15"
          fill="none"
          stroke={stitchColor}
          strokeOpacity="0.14"
          strokeWidth="0.95"
          strokeLinejoin="round"
        />
        {/* Œillet rivet camel (clin d'œil au denim/twill workwear) */}
        <circle
          cx="24"
          cy="9.9"
          r="2.6"
          fill="none"
          stroke={eyeletColor}
          strokeWidth="2.1"
        />
        {/* Chevron architectural cintre / toit d'entrepôt */}
        <polygon
          points="10.4,19.4 24,14.2 37.6,19.4 36.2,21.45 24,16.85 11.8,21.45"
          fill={hangerColor}
        />
        {/* Monogramme W varsity géométrique plein */}
        <path
          d="M10.4 22.8H16.2L19.2 33.8L24 23.2L28.8 33.8L31.8 22.8H37.6L32.1 39.4H26.1L24 33.4L21.9 39.4H15.9L10.4 22.8Z"
          fill={glyphColor}
        />
      </svg>

      {!isCompact && (
        <span className="inline-flex flex-col justify-center leading-none">
          <span className="inline-flex items-baseline">
            <span
              className={cn(
                "font-serif font-bold uppercase leading-none",
                wordmarkSizes[size]
              )}
            >
              WEARHOUSE
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "mx-[1.5px] font-mono font-bold leading-none",
                size === "sm"
                  ? "text-[12px]"
                  : size === "lg"
                    ? "text-[18px]"
                    : "text-[14px]"
              )}
              style={{ color: "#A67B52" }}
            >
              _
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-[2px] font-mono font-bold leading-none tabular-nums transition-colors duration-200",
                isLight
                  ? "bg-[#1E408A] text-[#F5F7FA] ring-1 ring-inset ring-white/15"
                  : "bg-[#1E408A] text-[#F5F7FA]",
                codeBadgeSizes[size]
              )}
            >
              229
            </span>
          </span>
          {showSubtitle && (
            <span
              className={cn(
                "mt-1.5 inline-flex items-center gap-1.5 font-sans text-[9px] font-semibold uppercase tracking-[0.26em]",
                isLight ? "text-ivory/65" : "text-taupe"
              )}
            >
              <span>Cotonou</span>
              <span
                className="inline-block h-[3px] w-[3px] rounded-full bg-[#A67B52]"
                aria-hidden="true"
              />
              <span>Vintage</span>
            </span>
          )}
        </span>
      )}
    </div>
  );
}
