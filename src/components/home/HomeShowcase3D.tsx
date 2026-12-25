"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Box, Move, Rotate3D, Vibrate } from "lucide-react";
import { MotionReveal, Studio3DSkeleton } from "@/components/ui";
import { ROUTES } from "@/lib/constants";

const HeroCanvas3D = dynamic(
  () => import("@/components/three/HeroCanvas3D").then((m) => m.HeroCanvas3D),
  {
    ssr: false,
    loading: () => (
      <Studio3DSkeleton
        dark={false}
        className="aspect-[4/5] w-full rounded-sm sm:aspect-[5/6]"
      />
    ),
  }
);

export function HomeShowcase3D() {
  const sectionRef = useRef<HTMLElement>(null);
  const [shouldLoad3D, setShouldLoad3D] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad3D(true);
          observer.disconnect();
        }
      },
      { rootMargin: "220px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="experience-3d"
      className="scroll-mt-20 border-y border-[#E2E7EE] bg-white py-20 lg:py-28"
    >
      <div className="mv-container">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Texte gauche */}
          <div className="space-y-6 lg:col-span-5">
            <MotionReveal>
              <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1E408A]">
                Studio interactif temps réel
              </p>
              <h2 className="mt-3 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(2rem,3.6vw,2.9rem)] font-bold leading-[1.06] tracking-[-0.025em] text-[#0F1A2B]">
                Testez les vrais vêtements en 3D souple
              </h2>
              <p className="mt-4 font-sans text-[15px] leading-relaxed text-[#4B5668]">
                Chaque pièce est mappée depuis sa vraie photo détourée. Vérifiez les motifs, la coupe et le tombé avant de commander sur WhatsApp.
              </p>
            </MotionReveal>

            <MotionReveal delay={0.08}>
              <div className="space-y-4 border-y border-[#E2E7EE] py-6">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-[#EBEEF3] text-[#1E408A]">
                    <Rotate3D className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0F1A2B]">
                      Tourner à 360°
                    </p>
                    <p className="mt-0.5 font-sans text-[13px] text-[#4B5668]">
                      Observez la face avant, le dos et les détails d’impression au doigt ou à la souris.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-[#EBEEF3] text-[#1E408A]">
                    <Move className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0F1A2B]">
                      Bouger librement
                    </p>
                    <p className="mt-0.5 font-sans text-[13px] text-[#4B5668]">
                      Attrapez le vêtement et déplacez-le dans la scène avec retour élastique fluide.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-[#EBEEF3] text-[#1E408A]">
                    <Vibrate className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0F1A2B]">
                      Secouer la matière
                    </p>
                    <p className="mt-0.5 font-sans text-[13px] text-[#4B5668]">
                      Déclenchez une ondulation souple pour ressentir la légèreté ou le grammage du tissu.
                    </p>
                  </div>
                </div>
              </div>
            </MotionReveal>

            <MotionReveal delay={0.14}>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={ROUTES.visualisation}
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-sm bg-[#0F1A2B] px-6 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#F5F7FA] transition-colors hover:bg-[#1E408A]"
                >
                  <Box className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                  Ouvrir la scène 3D
                </Link>
                <Link
                  href={ROUTES.boutique}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] px-6 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B]"
                >
                  Voir la boutique
                  <ArrowRight className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                </Link>
              </div>
            </MotionReveal>
          </div>

          {/* Canvas 3D droite */}
          <MotionReveal delay={0.1} className="lg:col-span-7">
            {shouldLoad3D ? (
              <HeroCanvas3D defaultTheme="light" />
            ) : (
              <button
                type="button"
                onClick={() => setShouldLoad3D(true)}
                className="group relative block aspect-[4/5] w-full overflow-hidden rounded-sm border border-[#E2E7EE] bg-[#EBEEF3] sm:aspect-[5/6]"
                aria-label="Charger la scène 3D interactive Wearhouse_229"
              >
                <Studio3DSkeleton dark={false} className="h-full w-full" />
                <span className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-sm bg-[#0F1A2B] px-5 py-2.5 font-sans text-[11px] font-semibold uppercase tracking-[0.15em] text-[#F5F7FA] transition-colors group-hover:bg-[#1E408A]">
                  Activer la scène 3D
                </span>
              </button>
            )}
          </MotionReveal>
        </div>
      </div>
    </section>
  );
}
