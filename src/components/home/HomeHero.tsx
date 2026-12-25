"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Box, CheckCircle2, MessageCircle } from "lucide-react";
import { ROUTES } from "@/lib/constants";
import { sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import type { StoreSettings } from "@/types";

export interface HomeHeroProps {
  settings: StoreSettings;
}

const WHATSAPP_FALLBACK = "22999999101";
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

function resolveWhatsAppNumber(raw?: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits || digits === "33600000000") return WHATSAPP_FALLBACK;
  return digits;
}

const HERO_PIECES = [
  {
    src: "/images/wearhouse/cutout-tshirt-old-navy-gris.png",
    label: "OLD NAVY",
    price: "4 000 FCFA",
    className:
      "left-[2%] top-[4%] z-20 w-[47%] -rotate-3 sm:left-[4%] sm:w-[44%]",
    plateClass: "bg-[#F5F7FA]",
    delay: 0.14,
  },
  {
    src: "/images/wearhouse/cutout-tshirt-hudson-valley-bleu.png",
    label: "HUDSON VALLEY",
    price: "4 000 FCFA",
    className:
      "right-[2%] top-[2%] z-10 w-[45%] rotate-3 sm:right-[3%] sm:w-[43%]",
    plateClass: "bg-[#EBEEF3]",
    delay: 0.22,
  },
  {
    src: "/images/wearhouse/cutout-tshirt-fighting-bears-marine.png",
    label: "FIGHTING 68 BEARS",
    price: "4 000 FCFA",
    className:
      "bottom-[3%] left-[6%] z-30 w-[46%] rotate-2 sm:left-[8%] sm:w-[43%]",
    plateClass: "bg-[#EBEEF3]",
    delay: 0.3,
  },
  {
    src: "/images/wearhouse/cutout-pantalon-baggy-barrel-camel.png",
    label: "BAGGY BARREL CAMEL",
    price: "7 000 FCFA",
    className:
      "bottom-[0%] right-[4%] z-20 w-[47%] -rotate-2 sm:right-[5%] sm:w-[44%]",
    plateClass: "bg-[#F5F7FA]",
    delay: 0.38,
  },
] as const;

export function HomeHero({ settings }: HomeHeroProps) {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const waHref = `https://wa.me/${resolveWhatsAppNumber(settings.whatsappNumber)}?text=${encodeURIComponent(
    "Bonjour Wearhouse_229, je veux découvrir les t-shirts (4 000 FCFA) et pantalons (7 000 FCFA) disponibles."
  )}`;

  return (
    <section className="relative overflow-hidden bg-[#0F1A2B] text-[#F5F7FA]">
      {/* Reflets architecturaux bleu cobalt subtils & grille fine */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(62% 58% at 78% 36%, rgba(30,64,138,0.48) 0%, rgba(15,26,43,0) 70%), radial-gradient(45% 45% at 15% 88%, rgba(166,123,82,0.16) 0%, rgba(15,26,43,0) 70%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #F5F7FA 1px, transparent 1px), linear-gradient(to bottom, #F5F7FA 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />

      <div className="mv-container relative z-10 py-14 sm:py-18 lg:py-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Colonne gauche : Identité forte, prix nets, CTA 3D & WhatsApp */}
          <div className="lg:col-span-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.45, ease: EASE_OUT }}
            >
              <span className="inline-flex items-center gap-2 rounded-sm border border-[#A67B52]/50 bg-[#A67B52]/12 px-3 py-1.5 font-sans text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#E6C9A8]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#A67B52]" aria-hidden="true" />
                Cotonou · Bénin · Drop disponible
              </span>
            </motion.div>

            <motion.h1
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.55,
                delay: prefersReducedMotion ? 0 : 0.08,
                ease: EASE_OUT,
              }}
              className="mt-5 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(2.8rem,6vw,4.7rem)] font-bold leading-[0.98] tracking-[-0.03em] text-white"
            >
              Wearhouse<span className="text-[#A67B52]">_229</span>
            </motion.h1>

            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.5,
                delay: prefersReducedMotion ? 0 : 0.16,
                ease: EASE_OUT,
              }}
              className="mt-5 max-w-xl font-sans text-[15.5px] leading-relaxed text-[#F5F7FA]/80 sm:text-[17px]"
            >
              Des vraies pièces sélectionnées, manipulables en 3D souple sous tous les angles avant de <strong className="font-semibold text-white">commander sur WhatsApp</strong>.
            </motion.p>

            {/* Encart prix fixes ultra-lisible */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.5,
                delay: prefersReducedMotion ? 0 : 0.24,
                ease: EASE_OUT,
              }}
              className="mt-7 grid max-w-md grid-cols-2 gap-3"
            >
              <div className="rounded-sm border border-white/15 bg-white/[0.06] px-4 py-3 backdrop-blur-sm">
                <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A67B52]">
                  T-shirts
                </p>
                <p className="mt-1 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.4rem] font-bold tabular-nums text-white sm:text-[1.55rem]">
                  4 000 FCFA
                </p>
              </div>
              <div className="rounded-sm border border-white/15 bg-white/[0.06] px-4 py-3 backdrop-blur-sm">
                <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A67B52]">
                  Pantalons
                </p>
                <p className="mt-1 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.4rem] font-bold tabular-nums text-white sm:text-[1.55rem]">
                  7 000 FCFA
                </p>
              </div>
            </motion.div>

            {/* Boutons principaux */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.5,
                delay: prefersReducedMotion ? 0 : 0.32,
                ease: EASE_OUT,
              }}
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5"
            >
              <Link
                href={ROUTES.visualisation}
                className="inline-flex h-[52px] items-center justify-center gap-2.5 rounded-sm bg-[#1E408A] px-7 font-sans text-[12px] font-semibold uppercase tracking-[0.15em] text-white transition-colors hover:bg-[#2751AC]"
              >
                <Box className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                Explorer en 3D
              </Link>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-[52px] items-center justify-center gap-2.5 rounded-sm bg-[#167A56] px-7 font-sans text-[12px] font-semibold uppercase tracking-[0.15em] text-white transition-colors hover:bg-[#116144]"
              >
                <MessageCircle className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                Commander sur WhatsApp
              </a>
            </motion.div>

            {/* Réassurance rapide */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.5,
                delay: prefersReducedMotion ? 0 : 0.42,
              }}
              className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-sans text-[12px] text-[#F5F7FA]/72"
            >
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#A67B52]" aria-hidden="true" />
                Sans compte client
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#A67B52]" aria-hidden="true" />
                Photos réelles détourées
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#A67B52]" aria-hidden="true" />
                WhatsApp · +229 99 99 91 01
              </span>
            </motion.div>
          </div>

          {/* Colonne droite : Composition flottante des 4 vrais habits détourés */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto aspect-[5/5] w-full max-w-[540px] sm:aspect-[11/10]">
              {/* Halo géométrique subtil derrière la composition */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[10%] rounded-full border border-white/10 bg-[#1E408A]/18 blur-2xl"
              />

              {HERO_PIECES.map((piece, idx) => (
                <motion.div
                  key={piece.src}
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: 26, scale: 0.94 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.65,
                    delay: prefersReducedMotion ? 0 : piece.delay,
                    ease: EASE_OUT,
                  }}
                  whileHover={
                    prefersReducedMotion
                      ? undefined
                      : { y: -8, scale: 1.04, zIndex: 40 }
                  }
                  className={`absolute ${piece.className}`}
                >
                  <Link
                    href={ROUTES.visualisation}
                    aria-label={`Voir ${piece.label} en 3D (${piece.price})`}
                    className={`group block overflow-hidden rounded-sm border border-white/25 ${piece.plateClass} p-3 shadow-[0_26px_54px_-22px_rgba(0,0,0,0.65)] transition-colors hover:border-[#A67B52] sm:p-4`}
                  >
                    <div className="relative aspect-[4/4] w-full">
                      <Image
                        src={piece.src}
                        alt={piece.label}
                        fill
                        priority={idx < 2}
                        sizes="(max-width: 640px) 44vw, 240px"
                        className="object-contain transition-transform duration-500 ease-[var(--ease-wearhouse)] group-hover:scale-[1.05]"
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#E2E7EE] pt-2">
                      <span className="truncate font-sans text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#0F1A2B]">
                        {piece.label}
                      </span>
                      <span className="shrink-0 font-sans text-[10px] font-semibold tabular-nums text-[#1E408A]">
                        {piece.price}
                      </span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
