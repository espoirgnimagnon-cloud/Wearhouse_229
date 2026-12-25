"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Box,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Shirt,
} from "lucide-react";
import { Input, Textarea } from "@/components/ui";
import { ROUTES } from "@/lib/constants";
import { sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import type { StoreSettings } from "@/types";

export interface ContactPageClientProps {
  settings: StoreSettings;
}

const WHATSAPP_FALLBACK = "22999999101";

function resolveWhatsAppNumber(raw?: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits || digits === "33600000000") return WHATSAPP_FALLBACK;
  return digits;
}

export function ContactPageClient({ settings }: ContactPageClientProps) {
  const waNumber = resolveWhatsAppNumber(settings.whatsappNumber);
  const [name, setName] = useState("");
  const [quartier, setQuartier] = useState("");
  const [message, setMessage] = useState("");
  const [opened, setOpened] = useState(false);

  const directWaHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    "Bonjour Wearhouse_229, je souhaite connaître les pièces disponibles et organiser un essayage ou une livraison à Cotonou."
  )}`;

  const handleSendToWhatsApp = (e: FormEvent) => {
    e.preventDefault();
    const lines = [
      "Bonjour Wearhouse_229,",
      "",
      name.trim() ? `• Nom : ${name.trim()}` : null,
      quartier.trim() ? `• Quartier / Ville : ${quartier.trim()}` : null,
      "",
      message.trim() || "Je souhaite des renseignements sur vos t-shirts (4 000 FCFA) et pantalons (7 000 FCFA).",
    ].filter((line): line is string => line !== null);

    const url = `https://wa.me/${waNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setOpened(true);
  };

  return (
    <div className="bg-[#F5F7FA] text-[#0F1A2B]">
      {/* Hero contact bleu marine */}
      <section className="border-b border-[#1E408A]/20 bg-[#0F1A2B] py-14 text-[#F5F7FA] lg:py-20">
        <div className="mv-container">
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A67B52]">
            Wearhouse_229 · Cotonou, Bénin
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(2.1rem,4.5vw,3.3rem)] font-bold leading-[1.06] tracking-[-0.025em] text-white">
            Écrire sur WhatsApp
          </h1>
          <p className="mt-3 max-w-2xl font-sans text-[15.5px] leading-relaxed text-[#F5F7FA]/78">
            Vérifiez une taille, demandez la disponibilité d’un modèle ou organisez une livraison rapide sur Cotonou. Réponse rapide sur WhatsApp.
          </p>

          <a
            href={directWaHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-7 inline-flex h-[56px] items-center justify-center gap-3 rounded-sm bg-[#167A56] px-8 font-sans text-[13px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#116144]"
          >
            <MessageCircle className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            <span>WhatsApp · +229 99 99 91 01</span>
          </a>
        </div>
      </section>

      {/* Infos + Message WhatsApp rapide */}
      <section className="mv-container py-14 lg:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Colonne gauche : Coordonnées simples + visuels */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-sm border border-[#E2E7EE] bg-white p-6">
              <h2 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.4rem] font-bold text-[#0F1A2B]">
                Infos pratiques
              </h2>
              <div className="mt-5 space-y-4 font-sans text-[14px] text-[#4B5668]">
                <p className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#1E408A]" strokeWidth={1.8} />
                  <span>
                    <strong className="block font-semibold text-[#0F1A2B]">Wearhouse_229 — WhatsApp &amp; Appel</strong>
                    <a href="tel:+22999999101" className="tabular-nums hover:text-[#1E408A]">
                      +229 99 99 91 01
                    </a>
                  </span>
                </p>
                <p className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1E408A]" strokeWidth={1.8} />
                  <span>
                    <strong className="block font-semibold text-[#0F1A2B]">Localisation</strong>
                    Cotonou, Bénin (livraison rapide &amp; remise en main propre)
                  </span>
                </p>
                <p className="flex items-start gap-3">
                  <Shirt className="mt-0.5 h-4 w-4 shrink-0 text-[#A67B52]" strokeWidth={1.8} />
                  <span>
                    <strong className="block font-semibold text-[#0F1A2B]">Tarifs fixes</strong>
                    T-shirts : <strong className="text-[#0F1A2B]">4 000 FCFA</strong> · Pantalons : <strong className="text-[#0F1A2B]">7 000 FCFA</strong>
                  </span>
                </p>
              </div>
            </div>

            {/* Aperçu 2 vraies pièces */}
            <div className="grid grid-cols-2 gap-3">
              <Link
                href={ROUTES.visualisation}
                className="group overflow-hidden rounded-sm border border-[#E2E7EE] bg-[#EBEEF3] p-4 transition-colors hover:border-[#0F1A2B]"
              >
                <div className="relative aspect-square w-full">
                  <Image
                    src="/images/wearhouse/cutout-tshirt-old-navy-gris.png"
                    alt="T-shirt Old Navy — Wearhouse_229"
                    fill
                    sizes="200px"
                    className="object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <p className="mt-2 font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-[#0F1A2B]">
                  T-shirts · 4 000 FCFA
                </p>
              </Link>
              <Link
                href={ROUTES.visualisation}
                className="group overflow-hidden rounded-sm border border-[#E2E7EE] bg-[#EBEEF3] p-4 transition-colors hover:border-[#0F1A2B]"
              >
                <div className="relative aspect-square w-full">
                  <Image
                    src="/images/wearhouse/cutout-pantalon-baggy-barrel-camel.png"
                    alt="Pantalon Baggy Barrel Camel — Wearhouse_229"
                    fill
                    sizes="200px"
                    className="object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <p className="mt-2 font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-[#0F1A2B]">
                  Pantalons · 7 000 FCFA
                </p>
              </Link>
            </div>
          </div>

          {/* Colonne droite : Formulaire direct -> WhatsApp */}
          <div className="rounded-sm border border-[#E2E7EE] bg-white p-6 sm:p-8 lg:col-span-7">
            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1E408A]">
              Message rapide
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.75rem] font-bold tracking-[-0.02em] text-[#0F1A2B]">
              Demander une disponibilité ou un essayage
            </h2>
            <p className="mt-2 font-sans text-[14px] leading-relaxed text-[#4B5668]">
              Écrivez votre question ci-dessous : elle s’ouvre directement pré-remplie sur WhatsApp (+229 99 99 91 01).
            </p>

            {opened && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 rounded-sm border border-[#167A56]/30 bg-[#E6ECE8] p-4 font-sans text-[13px] text-[#0F1A2B]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#167A56]" />
                <span>
                  Votre message s’est ouvert dans WhatsApp. Envoyez-le à Wearhouse_229 pour recevoir une réponse rapide !
                </span>
              </div>
            )}

            <form onSubmit={handleSendToWhatsApp} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Votre prénom / nom (facultatif)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : Junior"
                />
                <Input
                  label="Quartier à Cotonou (facultatif)"
                  value={quartier}
                  onChange={(e) => setQuartier(e.target.value)}
                  placeholder="Ex : Haie Vive, Fidjrossè…"
                />
              </div>

              <Textarea
                label="Votre message"
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ex : Bonjour, est-ce que le t-shirt Hudson Valley est dispo en taille L ?"
              />

              <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                <button
                  type="submit"
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-sm bg-[#167A56] px-6 font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#116144]"
                >
                  <Send className="h-4 w-4" strokeWidth={1.8} />
                  <span>Envoyer sur WhatsApp</span>
                </button>
                <Link
                  href={ROUTES.visualisation}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-sm border border-[#0F1A2B] bg-white px-6 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#0F1A2B] transition-colors hover:bg-[#0F1A2B] hover:text-white"
                >
                  <Box className="h-4 w-4" strokeWidth={1.7} />
                  <span>Scène 3D</span>
                </Link>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
