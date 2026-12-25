import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin, MessageCircle, Phone } from "lucide-react";
import { MotionReveal } from "@/components/ui";
import { ROUTES } from "@/lib/constants";
import { sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import type { StoreSettings } from "@/types";

export interface HomeBoutiqueInviteProps {
  settings: StoreSettings;
}

const WHATSAPP_FALLBACK = "22999999101";

function resolveWhatsAppNumber(raw?: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits || digits === "33600000000") return WHATSAPP_FALLBACK;
  return digits;
}

export function HomeBoutiqueInvite({ settings }: HomeBoutiqueInviteProps) {
  const waHref = `https://wa.me/${resolveWhatsAppNumber(settings.whatsappNumber)}?text=${encodeURIComponent(
    "Bonjour Wearhouse_229, je souhaite connaître la disponibilité d’un modèle et organiser la livraison sur Cotonou."
  )}`;

  return (
    <section className="border-t border-[#E2E7EE] bg-[#0F1A2B] py-20 text-[#F5F7FA] lg:py-24">
      <div className="mv-container">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Texte */}
          <div className="space-y-6 lg:col-span-6">
            <MotionReveal>
              <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A67B52]">
                Contact direct · Cotonou, Bénin
              </p>
              <h2 className="mt-3 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(2rem,3.6vw,2.85rem)] font-bold leading-[1.06] tracking-[-0.025em] text-white">
                Une pièce vous plaît ? Écrivez-nous sur WhatsApp.
              </h2>
              <p className="mt-4 font-sans text-[15px] leading-relaxed text-[#F5F7FA]/76">
                Confirmez la taille disponible, posez une question sur la coupe ou regroupez tout votre panier en un seul message WhatsApp. Réponse rapide tous les jours à Cotonou.
              </p>
            </MotionReveal>

            <MotionReveal delay={0.08}>
              <div className="space-y-2.5 border-y border-white/12 py-5 font-sans text-[13.5px] text-[#F5F7FA]/85">
                <p className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-[#A67B52]" strokeWidth={1.7} aria-hidden="true" />
                  <span>Cotonou, Bénin · Livraison rapide &amp; remise en main propre</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#A67B52]" strokeWidth={1.7} aria-hidden="true" />
                  <a href="tel:+22999999101" className="font-semibold tabular-nums hover:text-white">
                    +229 99 99 91 01 (WhatsApp)
                  </a>
                </p>
              </div>
            </MotionReveal>

            <MotionReveal delay={0.14}>
              <div className="flex flex-col gap-3 sm:flex-row">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-sm bg-[#167A56] px-7 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#116144]"
                >
                  <MessageCircle className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                  Écrire sur WhatsApp
                </a>
                <Link
                  href={ROUTES.contact}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-sm border border-white/25 bg-white/5 px-6 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#F5F7FA] transition-colors hover:border-white hover:bg-white/10"
                >
                  Page contact
                  <ArrowRight className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                </Link>
              </div>
            </MotionReveal>
          </div>

          {/* Mosaïque 3 vraies pièces */}
          <MotionReveal delay={0.1} className="lg:col-span-6">
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              {[
                {
                  src: "/images/wearhouse/cutout-tshirt-metropolitan-29-bordeaux.png",
                  label: "Metropolitan 29",
                  price: "4 000 FCFA",
                },
                {
                  src: "/images/wearhouse/cutout-tshirt-rio-grande-olive.png",
                  label: "Rio Grande",
                  price: "4 000 FCFA",
                },
                {
                  src: "/images/wearhouse/cutout-tshirt-midnight-jacks-blanc.png",
                  label: "Midnight Jacks",
                  price: "4 000 FCFA",
                },
              ].map((item) => (
                <Link
                  key={item.src}
                  href={ROUTES.visualisation}
                  className="group overflow-hidden rounded-sm border border-white/15 bg-[#EBEEF3] p-3 transition-transform duration-300 hover:-translate-y-1 hover:border-[#A67B52]"
                >
                  <div className="relative aspect-[3/4] w-full">
                    <Image
                      src={item.src}
                      alt={item.label}
                      fill
                      sizes="(max-width: 1024px) 30vw, 180px"
                      className="object-contain transition-transform duration-500 group-hover:scale-[1.06]"
                    />
                  </div>
                  <p className="mt-2 truncate font-sans text-[10px] font-bold uppercase tracking-[0.08em] text-[#0F1A2B]">
                    {item.label}
                  </p>
                  <p className="font-sans text-[10px] font-semibold tabular-nums text-[#1E408A]">
                    {item.price}
                  </p>
                </Link>
              ))}
            </div>
          </MotionReveal>
        </div>
      </div>
    </section>
  );
}
