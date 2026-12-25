import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface BrandLogoProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Variante visuelle du logotype Wearhouse_229 :
   * - "dark" : pour fonds clairs (#F5F7FA, #EBEEF3, #E2E7EE).
   * - "light" : pour fonds sombres (#0F1A2B, bannières navy, footer).
   * - "compact" : badge monogramme géométrique W·229 uniquement.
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
  md: "h-9 w-9",
  lg: "h-12 w-12",
} as const;

const wordmarkSizes = {
  sm: "text-sm tracking-[-0.02em]",
  md: "text-[1.05rem] sm:text-[1.125rem] tracking-[-0.025em]",
  lg: "text-xl sm:text-2xl tracking-[-0.03em]",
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

  const badgeFill = isLight ? "#1E408A" : "#0F1A2B";
  const badgeStroke = isLight ? "#FFFFFF" : "#0F1A2B";
  const glyphColor = "#FFFFFF";
  const accentColor = isLight ? "#93B4F5" : "#1E408A";

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2.5 select-none whitespace-nowrap",
        isLight ? "text-ivory" : "text-obsidian",
        className
      )}
      aria-label="Wearhouse_229"
      {...props}
    >
      {/* Badge monogramme géométrique streetwear W·229 */}
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn("shrink-0", markSizes[size])}
      >
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          fill={badgeFill}
          stroke={badgeStroke}
          strokeOpacity={isLight ? "0.28" : "1"}
          strokeWidth="1.2"
        />
        {/* Repère de coin streetwear bleu cobalt */}
        <path
          d="M31 1H39V9"
          stroke={isLight ? "#FFFFFF" : "#1E408A"}
          strokeOpacity={isLight ? "0.65" : "1"}
          strokeWidth="2"
        />
        {/* Lettre W géométrique affirmée */}
        <path
          d="M8.5 10.5L12.8 23.5L17 13L21.2 23.5L25.5 10.5"
          stroke={glyphColor}
          strokeWidth="2.4"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        {/* Point séparateur cobalt */}
        <rect
          x="28.3"
          y="19.5"
          width="3.2"
          height="3.2"
          fill={isLight ? "#93B4F5" : "#4E7CE0"}
        />
        {/* Signature 229 */}
        <text
          x="20"
          y="34.2"
          textAnchor="middle"
          fill="#FFFFFF"
          fillOpacity="0.92"
          fontFamily="var(--font-space-grotesk), Inter, sans-serif"
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="1.6"
        >
          229
        </text>
      </svg>

      {!isCompact && (
        <span className="inline-flex flex-col leading-none">
          <span
            className={cn(
              "font-serif font-bold",
              wordmarkSizes[size]
            )}
          >
            Wearhouse
            <span
              className="font-mono font-semibold"
              style={{ color: accentColor }}
            >
              _229
            </span>
          </span>
          {showSubtitle && (
            <span
              className={cn(
                "mt-1 font-sans text-[9px] font-medium uppercase tracking-[0.26em]",
                isLight ? "text-ivory/65" : "text-taupe"
              )}
            >
              Cotonou · Vintage
            </span>
          )}
        </span>
      )}
    </div>
  );
}
