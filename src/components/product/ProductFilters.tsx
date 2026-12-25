"use client";

import { useState } from "react";
import { Box, Check, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button, Drawer, Input, Select } from "@/components/ui";
import { FABRIC_LABELS, STANDARD_SIZES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Category, FabricType, ProductSortOption } from "@/types";

export interface CatalogFilterState {
  categorySlug: string;
  fabricType: string;
  sizeCode: string;
  colorSlug: string;
  minPrice: string;
  maxPrice: string;
  inStockOnly: boolean;
  has3DModelOnly: boolean;
  sort: ProductSortOption;
}

export interface ColorOptionItem {
  slug: string;
  name: string;
  hex: string;
}

export interface ProductFiltersProps {
  filters: CatalogFilterState;
  categories: Category[];
  availableColors: ColorOptionItem[];
  totalResults: number;
  onChange: (patch: Partial<CatalogFilterState>) => void;
  onReset: () => void;
}

const SORT_OPTIONS: { value: ProductSortOption; label: string }[] = [
  { value: "featured", label: "Sélection WEARHOUSE_229" },
  { value: "newest", label: "Nouveautés" },
  { value: "price_asc", label: "Prix croissant" },
  { value: "price_desc", label: "Prix décroissant" },
  { value: "name_asc", label: "Nom (A – Z)" },
];

const FABRIC_OPTIONS = Object.entries(FABRIC_LABELS) as [FabricType, string][];

function countActiveFilters(filters: CatalogFilterState): number {
  let count = 0;
  if (filters.categorySlug) count += 1;
  if (filters.fabricType) count += 1;
  if (filters.sizeCode) count += 1;
  if (filters.colorSlug) count += 1;
  if (filters.minPrice) count += 1;
  if (filters.maxPrice) count += 1;
  if (filters.inStockOnly) count += 1;
  if (filters.has3DModelOnly) count += 1;
  return count;
}

function FilterFields({
  filters,
  categories,
  availableColors,
  onChange,
  onReset,
}: Omit<ProductFiltersProps, "totalResults">) {
  const activeCount = countActiveFilters(filters);

  return (
    <div className="space-y-7">
      {/* Catégories */}
      <div className="space-y-2.5">
        <p className="mv-eyebrow text-obsidian">Catégorie</p>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => onChange({ categorySlug: "" })}
            className={cn(
              "flex items-center justify-between py-1.5 text-left font-sans text-[13px] transition-colors",
              !filters.categorySlug
                ? "font-medium text-obsidian"
                : "text-taupe hover:text-obsidian"
            )}
          >
            <span>Toutes les pièces</span>
            {!filters.categorySlug && <Check className="h-3.5 w-3.5 text-brass-dark" aria-hidden="true" />}
          </button>
          {categories.map((cat) => {
            const selected = filters.categorySlug === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  onChange({ categorySlug: selected ? "" : cat.slug })
                }
                className={cn(
                  "flex items-center justify-between py-1.5 text-left font-sans text-[13px] transition-colors",
                  selected
                    ? "font-medium text-obsidian"
                    : "text-taupe hover:text-obsidian"
                )}
              >
                <span>
                  {cat.name}
                  {typeof cat.productCount === "number" && (
                    <span className="ml-1.5 text-[11px] text-taupe-light">
                      ({cat.productCount})
                    </span>
                  )}
                </span>
                {selected && <Check className="h-3.5 w-3.5 text-brass-dark" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Matières */}
      <div className="space-y-2.5 border-t border-border/80 pt-5">
        <p className="mv-eyebrow text-obsidian">Matière</p>
        <div className="flex flex-wrap gap-1.5">
          {FABRIC_OPTIONS.map(([key, label]) => {
            const selected = filters.fabricType === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChange({ fabricType: selected ? "" : key })}
                className={cn(
                  "border px-2.5 py-1.5 font-sans text-[11px] transition-colors",
                  selected
                    ? "border-obsidian bg-obsidian text-alabaster"
                    : "border-border bg-ivory text-taupe hover:border-obsidian/50 hover:text-obsidian"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tailles */}
      <div className="space-y-3 border-t border-border/80 pt-5">
        <p className="mv-eyebrow text-obsidian">Taille</p>
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-1.5">
            {STANDARD_SIZES.filter((size) => !/^\d+$/.test(size.code)).map((size) => {
              const selected = filters.sizeCode === size.code;
              return (
                <button
                  key={size.id}
                  type="button"
                  onClick={() =>
                    onChange({ sizeCode: selected ? "" : size.code })
                  }
                  className={cn(
                    "flex h-9 items-center justify-center border font-sans text-[11.5px] font-medium transition-colors",
                    selected
                      ? "border-obsidian bg-obsidian text-alabaster"
                      : "border-border bg-ivory text-obsidian hover:border-obsidian/60"
                  )}
                >
                  {size.code}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {STANDARD_SIZES.filter((size) => /^\d+$/.test(size.code)).map((size) => {
              const selected = filters.sizeCode === size.code;
              return (
                <button
                  key={size.id}
                  type="button"
                  onClick={() =>
                    onChange({ sizeCode: selected ? "" : size.code })
                  }
                  className={cn(
                    "flex h-9 items-center justify-center border font-sans text-[11.5px] font-medium transition-colors",
                    selected
                      ? "border-obsidian bg-obsidian text-alabaster"
                      : "border-border bg-ivory text-obsidian hover:border-obsidian/60"
                  )}
                >
                  {size.code}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Couleurs */}
      {availableColors.length > 0 && (
        <div className="space-y-2.5 border-t border-border/80 pt-5">
          <p className="mv-eyebrow text-obsidian">Couleur</p>
          <div className="flex flex-wrap gap-2">
            {availableColors.map((color) => {
              const selected = filters.colorSlug === color.slug;
              return (
                <button
                  key={color.slug}
                  type="button"
                  title={color.name}
                  aria-label={`Filtrer par couleur ${color.name}`}
                  aria-pressed={selected}
                  onClick={() =>
                    onChange({ colorSlug: selected ? "" : color.slug })
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 border px-2 py-1 text-[11px] transition-colors",
                    selected
                      ? "border-obsidian bg-cream text-obsidian"
                      : "border-border bg-ivory text-taupe hover:border-obsidian/50"
                  )}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-obsidian/20"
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

      {/* Prix */}
      <div className="space-y-2.5 border-t border-border/80 pt-5">
        <p className="mv-eyebrow text-obsidian">Prix (€)</p>
        <div className="grid grid-cols-2 gap-2.5">
          <Input
            type="number"
            min={0}
            placeholder="Min"
            aria-label="Prix minimum"
            value={filters.minPrice}
            onChange={(e) => onChange({ minPrice: e.target.value })}
          />
          <Input
            type="number"
            min={0}
            placeholder="Max"
            aria-label="Prix maximum"
            value={filters.maxPrice}
            onChange={(e) => onChange({ maxPrice: e.target.value })}
          />
        </div>
      </div>

      {/* Options rapides */}
      <div className="space-y-3 border-t border-border/80 pt-5">
        <p className="mv-eyebrow text-obsidian">Disponibilité & 3D</p>
        <label className="flex cursor-pointer items-center gap-3 text-[13px] text-obsidian">
          <input
            type="checkbox"
            checked={filters.inStockOnly}
            onChange={(e) => onChange({ inStockOnly: e.target.checked })}
            className="h-4 w-4 accent-obsidian"
          />
          <span>En stock uniquement</span>
        </label>
        <label className="flex cursor-pointer items-center gap-3 text-[13px] text-obsidian">
          <input
            type="checkbox"
            checked={filters.has3DModelOnly}
            onChange={(e) => onChange({ has3DModelOnly: e.target.checked })}
            className="h-4 w-4 accent-obsidian"
          />
          <span className="inline-flex items-center gap-1.5">
            <Box className="h-3.5 w-3.5 text-brass-dark" strokeWidth={1.6} aria-hidden="true" />
            Aperçu 3D disponible
          </span>
        </label>
      </div>

      {activeCount > 0 && (
        <div className="border-t border-border/80 pt-5">
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={onReset}
          >
            Réinitialiser ({activeCount})
          </Button>
        </div>
      )}
    </div>
  );
}

export function ProductFilters({
  filters,
  categories,
  availableColors,
  totalResults,
  onChange,
  onReset,
}: ProductFiltersProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeCount = countActiveFilters(filters);

  return (
    <>
      {/* Barre de contrôle supérieure mobile & desktop */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-10 items-center gap-2 border border-border-strong bg-ivory px-4 font-sans text-[11px] font-medium uppercase tracking-[0.14em] text-obsidian transition-colors hover:border-obsidian lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
            Filtres
            {activeCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-obsidian px-1.5 text-[10px] text-alabaster">
                {activeCount}
              </span>
            )}
          </button>

          <p className="font-sans text-[12.5px] text-taupe">
            <span className="font-medium text-obsidian">{totalResults}</span>{" "}
            pièce{totalResults > 1 ? "s" : ""}
          </p>
        </div>

        <div className="w-[210px] sm:w-[240px]">
          <Select
            aria-label="Trier les pièces"
            value={filters.sort}
            onChange={(e) =>
              onChange({ sort: e.target.value as ProductSortOption })
            }
            options={SORT_OPTIONS}
            className="h-10 text-[12.5px]"
          />
        </div>
      </div>

      {/* Tiroir mobile des filtres */}
      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        title="Filtres"
        subtitle={`${totalResults} pièce${totalResults > 1 ? "s" : ""} affichée${totalResults > 1 ? "s" : ""}`}
        side="left"
        size="sm"
        footer={
          <div className="flex gap-2.5">
            {activeCount > 0 && (
              <Button variant="secondary" size="md" onClick={onReset}>
                Effacer
              </Button>
            )}
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={() => setMobileOpen(false)}
            >
              Voir ({totalResults})
            </Button>
          </div>
        }
      >
        <FilterFields
          filters={filters}
          categories={categories}
          availableColors={availableColors}
          onChange={onChange}
          onReset={onReset}
        />
      </Drawer>
    </>
  );
}

/**
 * Panneau latéral fixe des filtres affiché uniquement sur desktop (lg+).
 */
export function ProductFiltersSidebar(
  props: Omit<ProductFiltersProps, "totalResults">
) {
  return (
    <aside
      aria-label="Filtres du catalogue"
      className="hidden lg:sticky lg:top-[104px] lg:block lg:self-start lg:pr-6"
    >
      <FilterFields {...props} />
    </aside>
  );
}
