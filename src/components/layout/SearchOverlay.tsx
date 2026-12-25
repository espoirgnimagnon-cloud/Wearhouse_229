"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Box, Loader2, Search, X } from "lucide-react";
import { API_ROUTES, FABRIC_LABELS, ROUTES } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import type { ApiResponse, Product } from "@/types";

export interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

const SUGGESTED_QUERIES = [
  "Manteau",
  "Laine",
  "Denim",
  "Cuir",
  "Lin",
  "Robe",
] as const;

const WEARHOUSE_EASE = [0.22, 1, 0.36, 1] as const;

const emptySubscribe = () => () => {};

export function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const prefersReducedMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (trimmed) params.set("q", trimmed);
        params.set("pageSize", "6");
        if (!trimmed) params.set("featured", "true");

        const res = await fetch(`${API_ROUTES.products}?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error("Impossible de rechercher dans le catalogue.");
        }
        const json = (await res.json()) as ApiResponse<Product[]>;
        if (!json.ok) {
          throw new Error(json.error.message);
        }
        setResults(json.data);
        setTotalCount(json.meta?.count ?? json.data.length);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Une erreur est survenue lors de la recherche."
        );
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  if (!mounted) return null;

  const viewAllHref = query.trim()
    ? `${ROUTES.boutique}?q=${encodeURIComponent(query.trim())}`
    : ROUTES.boutique;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[90] flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Recherche dans le catalogue Wearhouse_229"
        >
          {/* Voile */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-obsidian/45 backdrop-blur-[3px]"
          />

          {/* Panneau supérieur */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -14 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.3, ease: WEARHOUSE_EASE }}
            className="relative z-10 max-h-[88dvh] w-full overflow-y-auto border-b border-border bg-alabaster shadow-[0_24px_60px_-24px_rgba(20,19,17,0.28)]"
          >
            <div className="mv-container py-6 sm:py-8">
              {/* Champ de recherche */}
              <div className="flex items-center gap-3 border-b border-obsidian/25 pb-4">
                <Search
                  className="h-5 w-5 shrink-0 text-taupe"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <input
                  ref={inputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher un manteau, une matière (lin, cuir, denim), une référence…"
                  aria-label="Rechercher un produit"
                  className="w-full bg-transparent font-serif text-[1.45rem] text-obsidian placeholder:text-taupe-light focus:outline-none sm:text-[1.85rem]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Effacer la recherche"
                    className="inline-flex h-9 items-center px-2 font-sans text-[11px] uppercase tracking-[0.14em] text-taupe transition-colors hover:text-obsidian"
                  >
                    Effacer
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer la recherche"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-border bg-cream/60 text-obsidian transition-colors hover:bg-cream"
                >
                  <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                </button>
              </div>

              {/* Suggestions rapides */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="mv-micro mr-1 text-taupe">Suggestions</span>
                {SUGGESTED_QUERIES.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setQuery(tag)}
                    className="border border-border bg-ivory px-3 py-1 font-sans text-[11px] uppercase tracking-[0.12em] text-obsidian transition-colors hover:border-obsidian hover:bg-cream"
                  >
                    {tag}
                  </button>
                ))}
              </div>

              {/* Résultats */}
              <div className="mt-7">
                <div className="mb-4 flex items-center justify-between gap-4">
                  <p className="mv-eyebrow text-taupe">
                    {loading
                      ? "Recherche en cours…"
                      : query.trim()
                        ? `${totalCount} résultat${totalCount > 1 ? "s" : ""} pour « ${query.trim()} »`
                        : "Sélection WEARHOUSE_229"}
                  </p>
                  <Link
                    href={viewAllHref}
                    onClick={onClose}
                    className="mv-link-underline font-sans text-[11px] font-medium uppercase tracking-[0.14em] text-obsidian"
                  >
                    Voir tout
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                </div>

                {error && (
                  <div className="border border-danger/30 bg-danger-soft px-4 py-3 text-[13px] text-danger">
                    {error}
                  </div>
                )}

                {loading && results.length === 0 ? (
                  <div className="flex items-center justify-center py-12 text-taupe">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    <span className="text-[13px]">Chargement du vestiaire…</span>
                  </div>
                ) : results.length === 0 ? (
                  <div className="border border-border bg-cream/40 px-6 py-12 text-center">
                    <p className="font-serif text-[1.4rem] text-obsidian">
                      Aucune pièce ne correspond à votre recherche.
                    </p>
                    <p className="mt-1.5 text-[13px] text-taupe">
                      Essayez un autre terme (laine, manteau, chemise, lin, cuir) ou parcourez l’ensemble de la boutique.
                    </p>
                    <Link
                      href={ROUTES.boutique}
                      onClick={onClose}
                      className="mt-5 inline-flex h-10 items-center border border-obsidian bg-obsidian px-6 font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-alabaster transition-colors hover:bg-obsidian-soft"
                    >
                      Explorer la boutique
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {results.map((product) => {
                      const img =
                        product.images.find((i) => i.isPrimary) ?? product.images[0];
                      return (
                        <Link
                          key={product.id}
                          href={ROUTES.productDetail(product.slug)}
                          onClick={onClose}
                          className="group flex items-center gap-4 border border-border/80 bg-ivory/70 p-2.5 transition-colors hover:border-border-strong hover:bg-ivory"
                        >
                          <div className="relative h-24 w-[72px] shrink-0 overflow-hidden bg-studio">
                            {img ? (
                              <Image
                                src={img.url}
                                alt={img.alt || product.name}
                                fill
                                sizes="72px"
                                className="object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-taupe-light">
                                <Search className="h-4 w-4" aria-hidden="true" />
                              </div>
                            )}
                            {product.model3d && (
                              <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 bg-obsidian/85 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.08em] text-alabaster">
                                <Box className="h-2.5 w-2.5" aria-hidden="true" />
                                3D
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="mv-micro text-taupe">
                              {FABRIC_LABELS[product.fabricType]}
                            </p>
                            <p className="mt-1 truncate font-serif text-[1.15rem] leading-snug text-obsidian group-hover:text-brass-dark">
                              {product.name}
                            </p>
                            <p className="mt-1 font-sans text-[13px] font-medium text-obsidian">
                              {formatPrice(product.price, product.currency)}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
