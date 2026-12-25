"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Menu, MessageCircle, Search, ShoppingBag } from "lucide-react";
import { BrandLogo } from "@/components/ui";
import { ROUTES } from "@/lib/constants";
import { sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import { MobileMenu } from "./MobileMenu";
import { SearchOverlay } from "./SearchOverlay";
import type { StoreSettings } from "@/types";

export interface StorefrontHeaderProps {
  settings: StoreSettings;
}

const WHATSAPP_FALLBACK = "22999999101";

const DESKTOP_LINKS = [
  { href: ROUTES.home, label: "Accueil", exact: true },
  { href: ROUTES.boutique, label: "Boutique", exact: false },
  { href: ROUTES.visualisation, label: "Visualisation 3D", exact: false },
  { href: ROUTES.collections, label: "Collections", exact: false },
  { href: ROUTES.contact, label: "Contact", exact: false },
] as const;

const emptySubscribe = () => () => {};

function resolveWhatsAppNumber(raw?: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits || digits === "33600000000") return WHATSAPP_FALLBACK;
  return digits;
}

export function StorefrontHeader({ settings }: StorefrontHeaderProps) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const cartCount = useCartStore((s) => s.getItemCount());
  const setCartOpen = useCartStore((s) => s.setOpen);
  const wishlistCount = useWishlistStore((s) => s.items.length);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const displayCartCount = mounted ? cartCount : 0;
  const displayWishlistCount = mounted ? wishlistCount : 0;

  const waHref = `https://wa.me/${resolveWhatsAppNumber(settings.whatsappNumber)}?text=${encodeURIComponent(
    "Bonjour Wearhouse_229, je souhaite voir les pièces disponibles et commander."
  )}`;

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 w-full transition-all duration-300",
          scrolled
            ? "border-b border-[#E2E7EE] bg-[#F5F7FA]/96 shadow-[0_6px_24px_-18px_rgba(15,26,43,0.18)] backdrop-blur-md"
            : "border-b border-[#E2E7EE]/85 bg-[#F5F7FA]/92 backdrop-blur-sm"
        )}
      >
        <div className="mv-container flex h-[68px] items-center justify-between gap-4 lg:h-[76px]">
          {/* Gauche : Menu mobile + Marque */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-[#E2E7EE] bg-white text-[#0F1A2B] transition-colors hover:border-[#0F1A2B] lg:hidden"
            >
              <Menu className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
            </button>

            <Link
              href={ROUTES.home}
              aria-label="Wearhouse_229 — Retour à l'accueil"
              className="inline-flex shrink-0 items-center gap-2.5"
            >
              <BrandLogo size="sm" className="lg:hidden" />
              <BrandLogo size="md" className="hidden lg:inline-flex" />
            </Link>
          </div>

          {/* Centre : Navigation épurée desktop */}
          <nav
            aria-label="Navigation principale"
            className="hidden items-center gap-5 lg:flex xl:gap-7"
          >
            {DESKTOP_LINKS.map((link) => {
              const isActive = link.exact
                ? pathname === "/"
                : Boolean(pathname?.startsWith(link.href));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "relative whitespace-nowrap py-1 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] transition-colors",
                    isActive
                      ? "text-[#1E408A]"
                      : "text-[#4B5668] hover:text-[#0F1A2B]"
                  )}
                >
                  {link.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-[#1E408A]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Droite : Actions + WhatsApp direct */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Rechercher un vêtement"
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm text-[#0F1A2B] transition-colors hover:bg-[#E2E7EE]/70"
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
            </button>

            <Link
              href={ROUTES.wishlist}
              aria-label={`Mes favoris (${displayWishlistCount})`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-sm text-[#0F1A2B] transition-colors hover:bg-[#E2E7EE]/70"
            >
              <Heart className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
              {displayWishlistCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1E408A] px-1 font-sans text-[9px] font-bold leading-none text-white">
                  {displayWishlistCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Ouvrir le panier (${displayCartCount})`}
              className="relative inline-flex h-10 items-center gap-1.5 rounded-sm border border-[#E2E7EE] bg-white px-2.5 text-[#0F1A2B] transition-colors hover:border-[#0F1A2B] sm:px-3"
            >
              <ShoppingBag className="h-[17px] w-[17px]" strokeWidth={1.7} aria-hidden="true" />
              <span className="hidden font-sans text-[11px] font-semibold uppercase tracking-[0.12em] sm:inline">
                Panier
              </span>
              {displayCartCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#0F1A2B] px-1.5 font-sans text-[10px] font-bold leading-none text-[#F5F7FA]">
                  {displayCartCount}
                </span>
              )}
            </button>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Commander sur WhatsApp (+229 99 99 91 01)"
              className="hidden h-10 items-center gap-1.5 rounded-sm bg-[#167A56] px-3.5 font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#116144] xl:inline-flex"
            >
              <MessageCircle className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </header>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      <MobileMenu
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        wishlistCount={displayWishlistCount}
        cartCount={displayCartCount}
        settings={settings}
      />
    </>
  );
}
