"use client";

import { useState } from "react";
import type { FabricType, Product3DModel } from "@/types";
import { cn } from "@/lib/utils";
import { GarmentViewer3D } from "./GarmentViewer3D";

export interface HeroFabricOption {
  id: string;
  label: string;
  subtitle: string;
  fabricType: FabricType;
  colorHex: string;
  glbUrl: string;
  fallbackImageUrl?: string;
  frontCutoutUrl?: string;
  backTextureUrl?: string;
  aspect?: number;
  garmentKind?: Product3DModel["garmentKind"];
  garmentStyle?: string;
}

const DEFAULT_SHOWCASE_OPTIONS: readonly HeroFabricOption[] = [
  {
    id: "old-navy",
    label: "Old Navy",
    subtitle: "Ringer tee gris chiné · Coton vintage",
    fabricType: "cotton",
    colorHex: "#4E5054",
    glbUrl: "/models/tshirt-coton.glb",
    fallbackImageUrl: "/images/wearhouse/old-navy-grey.jpg",
    frontCutoutUrl: "/images/wearhouse/cutout-tshirt-old-navy-gris.png",
    backTextureUrl: "/images/wearhouse/back-tshirt-old-navy-gris.png",
    aspect: 1.021,
    garmentKind: "tee",
    garmentStyle: "ringer",
  },
  {
    id: "hudson-valley",
    label: "Hudson Valley",
    subtitle: "Ringer tee bleu royal · Jersey épais",
    fabricType: "cotton",
    colorHex: "#27437B",
    glbUrl: "/models/tshirt-coton.glb",
    fallbackImageUrl: "/images/wearhouse/hudson-valley-blue.jpg",
    frontCutoutUrl: "/images/wearhouse/cutout-tshirt-hudson-valley-bleu.png",
    backTextureUrl: "/images/wearhouse/back-tshirt-hudson-valley-bleu.png",
    aspect: 1.1074,
    garmentKind: "tee",
    garmentStyle: "ringer",
  },
  {
    id: "fighting-bears",
    label: "68 Bears",
    subtitle: "Raglan marine & écru · Coupe relaxed",
    fabricType: "cotton",
    colorHex: "#1A233A",
    glbUrl: "/models/tshirt-coton.glb",
    fallbackImageUrl: "/images/wearhouse/fighting-68-bears-navy.jpg",
    frontCutoutUrl: "/images/wearhouse/cutout-tshirt-fighting-bears-marine.png",
    backTextureUrl: "/images/wearhouse/back-tshirt-fighting-bears-marine.png",
    aspect: 1.2559,
    garmentKind: "tee",
    garmentStyle: "raglan",
  },
  {
    id: "baggy-barrel",
    label: "Baggy Camel",
    subtitle: "Pantalon barrel denim camel · Toile dense",
    fabricType: "denim",
    colorHex: "#9F7249",
    glbUrl: "/models/pantalon-laine.glb",
    fallbackImageUrl: "/images/wearhouse/baggy-barrel-camel.jpg",
    frontCutoutUrl: "/images/wearhouse/cutout-pantalon-baggy-barrel-camel.png",
    backTextureUrl: "/images/wearhouse/back-pantalon-baggy-barrel-camel.png",
    aspect: 0.6375,
    garmentKind: "pants",
    garmentStyle: "baggy",
  },
] as const;

export interface HeroCanvas3DProps {
  options?: readonly HeroFabricOption[];
  defaultOptionId?: string;
  defaultTheme?: "light" | "dark";
  className?: string;
}

/**
 * Vitrine 3D éditoriale ultra-légère permettant de manipuler les vraies pièces
 * Wearhouse_229 mappées en tissu soft-body double-face (tourner, bouger, secouer).
 */
export function HeroCanvas3D({
  options = DEFAULT_SHOWCASE_OPTIONS,
  defaultOptionId = "old-navy",
  defaultTheme = "light",
  className,
}: HeroCanvas3DProps) {
  const [selectedId, setSelectedId] = useState(defaultOptionId);

  const active =
    options.find((opt) => opt.id === selectedId) ?? options[0];

  const model: Product3DModel = {
    id: `hero-${active.id}`,
    productId: `showcase-${active.id}`,
    glbUrl: active.glbUrl,
    format: "glb",
    isProceduralDemo: !active.frontCutoutUrl,
    label: `${active.label} — ${active.subtitle}`,
    fabricType: active.fabricType,
    defaultColorHex: active.colorHex,
    frontCutoutUrl: active.frontCutoutUrl,
    backTextureUrl: active.backTextureUrl,
    aspect: active.aspect,
    garmentKind: active.garmentKind,
    garmentStyle: active.garmentStyle,
  };

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <GarmentViewer3D
        model={model}
        productName={`${active.label} — ${active.subtitle}`}
        colorHex={active.colorHex}
        fabricType={active.fabricType}
        fallbackImageUrl={active.fallbackImageUrl}
        defaultTheme={defaultTheme}
        autoRotate
        compact
        className="aspect-[4/5] w-full sm:aspect-[5/6]"
      />

      {/* Sélecteur minimaliste des 4 pièces stars Wearhouse_229 */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="inline-flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Sélectionner une pièce 3D Wearhouse_229"
        >
          {options.map((opt) => {
            const isSelected = opt.id === active.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedId(opt.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-sm border px-3 py-2 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors",
                  isSelected
                    ? "border-[#0F1A2B] bg-[#0F1A2B] text-white"
                    : "border-slate-300 bg-[#F4F6FA]/85 text-slate-700 hover:border-[#0F1A2B]/60 hover:text-[#0F1A2B]",
                )}
              >
                <span
                  className={cn(
                    "h-2.5 w-2.5 rounded-full border",
                    isSelected ? "border-white/40" : "border-slate-400/70",
                  )}
                  style={{ backgroundColor: opt.colorHex }}
                  aria-hidden="true"
                />
                {opt.label}
              </button>
            );
          })}
        </div>

        <p className="text-[11px] tracking-[0.04em] text-slate-500">
          {active.subtitle}
        </p>
      </div>
    </div>
  );
}
