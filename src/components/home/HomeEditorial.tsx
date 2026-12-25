import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MotionReveal } from "@/components/ui";
import { ROUTES } from "@/lib/constants";

const STEPS = [
  {
    number: "01",
    title: "Choisissez vos vraies pièces",
    body: "Toutes les photos sont celles des vêtements réels du stock Wearhouse_229 — zéro mauvaise surprise à la réception.",
  },
  {
    number: "02",
    title: "Manipulez en 3D & choisissez la taille",
    body: "Faites tourner, bouger et secouer chaque habit sur la scène interactive, puis sélectionnez votre taille exacte.",
  },
  {
    number: "03",
    title: "Commander sur WhatsApp",
    body: "Sans inscription ni carte bancaire : un seul message pré-rempli est envoyé sur WhatsApp (+229 99 99 91 01) pour confirmer et livrer.",
  },
] as const;

export function HomeEditorial() {
  return (
    <section className="border-t border-[#E2E7EE] bg-[#F5F7FA] py-20 lg:py-28">
      <div className="mv-container">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Composition 2 vraies pièces détourées */}
          <div className="grid grid-cols-12 gap-4 lg:col-span-6">
            <MotionReveal className="col-span-7">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm border border-[#E2E7EE] bg-[#EBEEF3] p-5">
                <div className="relative h-full w-full">
                  <Image
                    src="/images/wearhouse/cutout-tshirt-hudson-valley-bleu.png"
                    alt="T-shirt Hudson Valley bleu — Wearhouse_229"
                    fill
                    sizes="(max-width: 1024px) 60vw, 30vw"
                    className="object-contain"
                  />
                </div>
              </div>
            </MotionReveal>
            <MotionReveal delay={0.1} className="col-span-5 mt-10">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm border border-[#E2E7EE] bg-white p-4">
                <div className="relative h-full w-full">
                  <Image
                    src="/images/wearhouse/cutout-pantalon-baggy-barrel-camel.png"
                    alt="Pantalon Baggy Barrel Camel — Wearhouse_229"
                    fill
                    sizes="(max-width: 1024px) 40vw, 20vw"
                    className="object-contain"
                  />
                </div>
              </div>
            </MotionReveal>
          </div>

          {/* Comment commander simple et clair */}
          <div className="space-y-7 lg:col-span-6">
            <MotionReveal>
              <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1E408A]">
                Simple · Rapide · Transparent
              </p>
              <h2 className="mt-3 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(1.95rem,3.4vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.025em] text-[#0F1A2B]">
                Comment commander chez Wearhouse_229 ?
              </h2>
              <p className="mt-4 font-sans text-[15px] leading-relaxed text-[#4B5668]">
                Pas de mot de passe, pas de formulaires interminables. Des prix clairs (<strong className="font-semibold text-[#0F1A2B]">4 000 FCFA</strong> les t-shirts, <strong className="font-semibold text-[#0F1A2B]">7 000 FCFA</strong> les pantalons) et un échange humain direct.
              </p>
            </MotionReveal>

            <div className="divide-y divide-[#E2E7EE] border-y border-[#E2E7EE]">
              {STEPS.map((step, idx) => (
                <MotionReveal key={step.number} delay={0.06 * idx}>
                  <div className="flex gap-5 py-5">
                    <span className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.35rem] font-bold leading-none tabular-nums text-[#A67B52]">
                      {step.number}
                    </span>
                    <div>
                      <h3 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.15rem] font-semibold leading-tight text-[#0F1A2B]">
                        {step.title}
                      </h3>
                      <p className="mt-1.5 font-sans text-[13.5px] leading-relaxed text-[#4B5668]">
                        {step.body}
                      </p>
                    </div>
                  </div>
                </MotionReveal>
              ))}
            </div>

            <MotionReveal delay={0.18}>
              <Link
                href={ROUTES.visualisation}
                className="inline-flex h-12 items-center gap-2 rounded-sm bg-[#0F1A2B] px-6 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#F5F7FA] transition-colors hover:bg-[#1E408A]"
              >
                Lancer la scène 3D
                <ArrowRight className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              </Link>
            </MotionReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
