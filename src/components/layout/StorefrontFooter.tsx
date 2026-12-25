import Link from "next/link";
import { MapPin, MessageCircle, Phone, Shirt, Sparkles } from "lucide-react";
import { BrandLogo } from "@/components/ui";
import { ROUTES } from "@/lib/constants";
import { sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import type { StoreSettings } from "@/types";

export interface StorefrontFooterProps {
  settings: StoreSettings;
}

const WHATSAPP_FALLBACK = "22999999101";

function resolveWhatsAppNumber(raw?: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits || digits === "33600000000") return WHATSAPP_FALLBACK;
  return digits;
}

export function StorefrontFooter({ settings }: StorefrontFooterProps) {
  const year = 2026;
  const waNumber = resolveWhatsAppNumber(settings.whatsappNumber);
  const waHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    "Bonjour Wearhouse_229, je souhaite un renseignement ou passer commande."
  )}`;

  return (
    <footer className="border-t border-[#1E408A]/25 bg-[#0F1A2B] text-[#F5F7FA]">
      <div className="mv-container py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          {/* Colonne 1 : Wearhouse_229 */}
          <div className="space-y-4">
            <Link href={ROUTES.home} className="inline-flex">
              <BrandLogo variant="light" layout="stacked" size="md" showSubtitle />
            </Link>
            <p className="max-w-[290px] font-sans text-[13.5px] leading-relaxed text-[#F5F7FA]/72">
              Sélection streetwear &amp; vintage à Cotonou. Explorez les vrais vêtements en 3D souple et commandez directement sur WhatsApp sans créer de compte.
            </p>
            <div className="inline-flex flex-wrap items-center gap-2 rounded-sm border border-white/15 bg-white/5 px-3 py-2 font-sans text-[11px] font-semibold tracking-[0.06em] text-[#F5F7FA]">
              <Shirt className="h-3.5 w-3.5 text-[#A67B52]" aria-hidden="true" />
              <span>T-shirts 4 000 FCFA</span>
              <span className="text-white/30">·</span>
              <span>Pantalons 7 000 FCFA</span>
            </div>
          </div>

          {/* Colonne 2 : Navigation rapide */}
          <div className="space-y-4">
            <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A67B52]">
              Navigation
            </h3>
            <ul className="space-y-2.5 font-sans text-[13.5px] text-[#F5F7FA]/78">
              <li>
                <Link href={ROUTES.home} className="transition-colors hover:text-white">
                  Accueil
                </Link>
              </li>
              <li>
                <Link href={ROUTES.boutique} className="transition-colors hover:text-white">
                  Boutique
                </Link>
              </li>
              <li>
                <Link href={ROUTES.visualisation} className="transition-colors hover:text-white">
                  Visualisation 3D
                </Link>
              </li>
              <li>
                <Link href={ROUTES.collections} className="transition-colors hover:text-white">
                  Collections
                </Link>
              </li>
              <li>
                <Link href={ROUTES.wishlist} className="transition-colors hover:text-white">
                  Favoris
                </Link>
              </li>
              <li>
                <Link href={ROUTES.cart} className="transition-colors hover:text-white">
                  Panier WhatsApp
                </Link>
              </li>
            </ul>
          </div>

          {/* Colonne 3 : Prix & Commande */}
          <div className="space-y-4">
            <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A67B52]">
              Tarifs transparents
            </h3>
            <ul className="space-y-3 font-sans text-[13.5px] text-[#F5F7FA]/78">
              <li className="flex items-center justify-between border-b border-white/10 pb-2">
                <span>T-shirts</span>
                <strong className="font-semibold text-white tabular-nums">4 000 FCFA</strong>
              </li>
              <li className="flex items-center justify-between border-b border-white/10 pb-2">
                <span>Pantalons</span>
                <strong className="font-semibold text-white tabular-nums">7 000 FCFA</strong>
              </li>
              <li className="flex items-start gap-2 pt-1 text-[12.5px] text-[#F5F7FA]/68">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A67B52]" aria-hidden="true" />
                <span>Confirmation de stock, taille et livraison directement sur WhatsApp (+229 99 99 91 01).</span>
              </li>
            </ul>
          </div>

          {/* Colonne 4 : Contact direct WhatsApp */}
          <div className="space-y-4">
            <h3 className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A67B52]">
              Commande sur WhatsApp
            </h3>
            <div className="space-y-2.5 font-sans text-[13.5px] text-[#F5F7FA]/78">
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#A67B52]" strokeWidth={1.7} aria-hidden="true" />
                <span>Cotonou, Bénin</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#A67B52]" strokeWidth={1.7} aria-hidden="true" />
                <a href="tel:+22999999101" className="tabular-nums transition-colors hover:text-white">
                  +229 99 99 91 01
                </a>
              </p>
            </div>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-[#167A56] px-4 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#116144]"
            >
              <MessageCircle className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              <span>Écrire sur WhatsApp</span>
            </a>

            <Link
              href={ROUTES.contact}
              className="inline-block font-sans text-[12px] text-[#F5F7FA]/68 underline underline-offset-4 transition-colors hover:text-white"
            >
              Page contact &amp; infos livraison
            </Link>
          </div>
        </div>

        {/* Bas de page sobre */}
        <div className="mt-14 flex flex-col gap-3 border-t border-white/12 pt-6 font-sans text-[12px] text-[#F5F7FA]/58 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Wearhouse_229 · Cotonou, Bénin. Tous droits réservés.</p>
          <p>Sans création de compte · Commande simple sur WhatsApp (+229 99 99 91 01).</p>
        </div>
      </div>
    </footer>
  );
}
