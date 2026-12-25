"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Heart,
  MapPin,
  MessageCircle,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui";
import { ROUTES } from "@/lib/constants";
import { sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { StoreSettings } from "@/types";

export interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
  onOpenSearch: () => void;
  onOpenCart: () => void;
  wishlistCount: number;
  cartCount: number;
  settings: StoreSettings;
}

const WHATSAPP_FALLBACK = "22999999101";

const NAV_LINKS = [
  { href: ROUTES.home, label: "Accueil", subtitle: "Wearhouse_229 · Cotonou", exact: true },
  { href: ROUTES.boutique, label: "Boutique", subtitle: "T-shirts 4 000 FCFA · Pantalons 7 000 FCFA", exact: false },
  { href: ROUTES.visualisation, label: "Visualisation 3D", subtitle: "Manipuler les vrais vêtements en 3D", exact: false },
  { href: ROUTES.collections, label: "Collections", subtitle: "Drops & sélection disponible", exact: false },
  { href: ROUTES.contact, label: "Contact", subtitle: "WhatsApp · +229 99 99 91 01", exact: false },
] as const;

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const emptySubscribe = () => () => {};

function resolveWhatsAppNumber(raw?: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits || digits === "33600000000") return WHATSAPP_FALLBACK;
  return digits;
}

export function MobileMenu({
  open,
  onClose,
  onOpenSearch,
  onOpenCart,
  wishlistCount,
  cartCount,
  settings,
}: MobileMenuProps) {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!mounted) return null;

  const waHref = `https://wa.me/${resolveWhatsAppNumber(settings.whatsappNumber)}?text=${encodeURIComponent(
    "Bonjour Wearhouse_229, je souhaite connaître les pièces et tailles disponibles."
  )}`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation principale mobile"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: EASE_OUT }}
          className="fixed inset-0 z-[80] flex h-[100dvh] flex-col bg-[#F5F7FA] text-[#0F1A2B] lg:hidden"
        >
          {/* En-tête */}
          <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-[#E2E7EE] bg-white px-5">
            <Link href={ROUTES.home} onClick={onClose} className="inline-flex items-center">
              <BrandLogo size="sm" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B]"
            >
              <X className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>

          {/* Contenu */}
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto px-5 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))]">
            <div>
              {/* Recherche */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSearch();
                }}
                className="mb-6 flex h-12 w-full items-center justify-between rounded-sm border border-[#E2E7EE] bg-white px-4 text-left text-[#4B5668] transition-colors hover:border-[#0F1A2B] hover:text-[#0F1A2B]"
              >
                <span className="inline-flex items-center gap-3 font-sans text-[13px]">
                  <Search className="h-4 w-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                  Rechercher un t-shirt, un pantalon…
                </span>
                <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4B5668]/70">
                  Ctrl K
                </span>
              </button>

              {/* Liens */}
              <nav aria-label="Menu mobile">
                <ul className="divide-y divide-[#E2E7EE] border-y border-[#E2E7EE]">
                  {NAV_LINKS.map((item, idx) => {
                    const isActive = item.exact
                      ? pathname === "/"
                      : Boolean(pathname?.startsWith(item.href));
                    return (
                      <motion.li
                        key={item.href}
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.3,
                          delay: prefersReducedMotion ? 0 : 0.035 * idx,
                          ease: EASE_OUT,
                        }}
                      >
                        <Link
                          href={item.href}
                          onClick={onClose}
                          className="group flex items-center justify-between py-4"
                        >
                          <div>
                            <span
                              className={cn(
                                "block font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.45rem] font-semibold tracking-tight transition-colors",
                                isActive
                                  ? "text-[#1E408A]"
                                  : "text-[#0F1A2B] group-hover:text-[#1E408A]"
                              )}
                            >
                              {item.label}
                            </span>
                            <span className="mt-0.5 block font-sans text-[11px] font-medium uppercase tracking-[0.1em] text-[#4B5668]">
                              {item.subtitle}
                            </span>
                          </div>
                          <ArrowUpRight
                            className="h-4 w-4 text-[#4B5668] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1E408A]"
                            strokeWidth={1.7}
                            aria-hidden="true"
                          />
                        </Link>
                      </motion.li>
                    );
                  })}
                </ul>
              </nav>

              {/* Favoris & Panier */}
              <div className="mt-6 grid grid-cols-2 gap-3">
                <Link
                  href={ROUTES.wishlist}
                  onClick={onClose}
                  className="flex h-12 items-center justify-center gap-2 rounded-sm border border-[#E2E7EE] bg-white font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B]"
                >
                  <Heart className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                  Favoris ({wishlistCount})
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCart();
                  }}
                  className="flex h-12 items-center justify-center gap-2 rounded-sm bg-[#0F1A2B] font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F5F7FA] transition-colors hover:bg-[#1E408A]"
                >
                  <ShoppingBag className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                  Panier ({cartCount})
                </button>
              </div>
            </div>

            {/* Pied du menu : WhatsApp direct */}
            <div className="mt-8 space-y-4 border-t border-[#E2E7EE] pt-6">
              <div className="rounded-sm bg-[#0F1A2B] p-4 text-[#F5F7FA]">
                <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A67B52]">
                  Tarifs fixes · Stock limité
                </p>
                <p className="mt-1 font-sans text-[13px] font-semibold">
                  T-shirts 4 000 FCFA · Pantalons 7 000 FCFA
                </p>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-[#167A56] px-4 font-sans text-[11.5px] font-semibold uppercase tracking-[0.13em] text-white transition-colors hover:bg-[#116144]"
                >
                  <MessageCircle className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                  WhatsApp · +229 99 99 91 01
                </a>
              </div>

              <div className="flex items-center gap-2 text-[12px] text-[#4B5668]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1E408A]" aria-hidden="true" />
                <span>Cotonou, Bénin · Commande directe sur WhatsApp</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
