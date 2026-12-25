"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Box,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { Input, Textarea } from "@/components/ui";
import { SEED_SETTINGS } from "@/data/catalog-seed";
import { API_ROUTES, ROUTES } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import { buildWhatsAppCartUrl, sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import { useCartStore } from "@/store/cart-store";
import type { ApiResponse, StoreSettings } from "@/types";

const WHATSAPP_FALLBACK = "22999999101";
const emptySubscribe = () => () => {};

function resolveWhatsAppNumber(raw?: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits || digits === "33600000000") return WHATSAPP_FALLBACK;
  return digits;
}

function isCutoutImage(url?: string): boolean {
  return Boolean(url && (url.includes("cutout-") || url.endsWith(".png")));
}

export default function CartPage() {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [settings, setSettings] = useState<StoreSettings>(SEED_SETTINGS);

  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clearCart);
  const getSubtotal = useCartStore((s) => s.getSubtotal);

  const [customerName, setCustomerName] = useState("");
  const [quartier, setQuartier] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    fetch(API_ROUTES.settings)
      .then((res) => res.json())
      .then((json: ApiResponse<StoreSettings>) => {
        if (json.ok) setSettings(json.data);
      })
      .catch(() => {
        // Fallback conservé
      });
  }, []);

  if (!mounted) {
    return (
      <div className="mv-container py-20">
        <div className="h-10 w-56 mv-skeleton" />
      </div>
    );
  }

  const subtotal = getSubtotal();
  const currency = items[0]?.currency ?? "XOF";

  const whatsappUrl = buildWhatsAppCartUrl({
    whatsappNumber: resolveWhatsAppNumber(settings.whatsappNumber),
    items,
    customerName: customerName.trim() || undefined,
    customerCity: quartier.trim() || undefined,
    notes: notes.trim() || undefined,
    currency,
  });

  return (
    <div className="bg-[#F5F7FA] text-[#0F1A2B]">
      {/* En-tête */}
      <section className="border-b border-[#E2E7EE] bg-[#0F1A2B] py-12 text-[#F5F7FA] lg:py-16">
        <div className="mv-container">
          <Link
            href={ROUTES.boutique}
            className="mb-4 inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F5F7FA]/75 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Retour à la boutique
          </Link>
          <h1 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[clamp(2rem,4vw,3rem)] font-bold leading-tight tracking-[-0.025em] text-white">
            Votre panier WhatsApp
          </h1>
          <p className="mt-2 max-w-xl font-sans text-[14.5px] text-[#F5F7FA]/75">
            Sans compte client ni paiement en ligne : regroupez vos pièces et envoyez un seul message récapitulatif sur <strong className="text-white">WhatsApp (+229 99 99 91 01)</strong>.
          </p>
        </div>
      </section>

      <section className="mv-container py-10 lg:py-14">
        {items.length === 0 ? (
          <div className="rounded-sm border border-[#E2E7EE] bg-white px-6 py-20 text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-sm border border-[#E2E7EE] bg-[#EBEEF3] text-[#4B5668]">
              <ShoppingBag className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <h2 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.6rem] font-bold text-[#0F1A2B]">
              Votre panier est vide
            </h2>
            <p className="mx-auto mt-2 max-w-md font-sans text-[14px] text-[#4B5668]">
              T-shirts à <strong className="text-[#0F1A2B]">4 000 FCFA</strong> et pantalons à <strong className="text-[#0F1A2B]">7 000 FCFA</strong> disponibles dès maintenant.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href={ROUTES.visualisation}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-sm bg-[#1E408A] px-7 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#0F1A2B]"
              >
                <Box className="h-4 w-4" aria-hidden="true" />
                Ouvrir la scène 3D
              </Link>
              <Link
                href={ROUTES.boutique}
                className="inline-flex h-12 items-center justify-center rounded-sm border border-[#0F1A2B] bg-white px-7 font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#0F1A2B] transition-colors hover:bg-[#0F1A2B] hover:text-white"
              >
                Voir la boutique
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Articles */}
            <div className="lg:col-span-7">
              <div className="rounded-sm border border-[#E2E7EE] bg-white">
                <ul className="divide-y divide-[#E2E7EE]">
                  {items.map((item) => {
                    const cutout = isCutoutImage(item.imageUrl);
                    return (
                      <li key={item.id} className="flex gap-4 p-4 sm:gap-5 sm:p-5">
                        <Link
                          href={ROUTES.productDetail(item.slug)}
                          className={`relative h-28 w-24 shrink-0 overflow-hidden rounded-sm border border-[#E2E7EE] bg-[#EBEEF3] sm:h-32 sm:w-28 ${cutout ? "p-2" : ""}`}
                        >
                          <div className="relative h-full w-full">
                            <Image
                              src={item.imageUrl}
                              alt={item.name}
                              fill
                              sizes="112px"
                              className={cutout ? "object-contain" : "object-cover"}
                            />
                          </div>
                        </Link>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <Link
                                href={ROUTES.productDetail(item.slug)}
                                className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.1rem] font-semibold leading-snug text-[#0F1A2B] hover:text-[#1E408A]"
                              >
                                {item.name}
                              </Link>
                              <button
                                type="button"
                                onClick={() => removeItem(item.variantId)}
                                aria-label={`Supprimer ${item.name}`}
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-[#4B5668] transition-colors hover:bg-[#F3E6E4] hover:text-[#8C3B32]"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-[12.5px] text-[#4B5668]">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="h-3 w-3 rounded-full border border-[#0F1A2B]/20"
                                  style={{ backgroundColor: item.colorHex }}
                                  aria-hidden="true"
                                />
                                {item.colorName}
                              </span>
                              <span className="font-semibold text-[#0F1A2B]">
                                Taille {item.sizeCode}
                              </span>
                              <span className="text-[11px] uppercase text-[#4B5668]/80">
                                {item.sku}
                              </span>
                            </div>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                            <div className="inline-flex items-center rounded-sm border border-[#E2E7EE] bg-[#F5F7FA]">
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(item.variantId, item.quantity - 1)
                                }
                                aria-label={`Diminuer la quantité de ${item.name}`}
                                className="inline-flex h-9 w-9 items-center justify-center hover:bg-[#E2E7EE]"
                              >
                                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <span className="inline-flex min-w-[34px] items-center justify-center font-sans text-[13px] font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(item.variantId, item.quantity + 1)
                                }
                                disabled={item.quantity >= (item.maxStock || 99)}
                                aria-label={`Augmenter la quantité de ${item.name}`}
                                className="inline-flex h-9 w-9 items-center justify-center hover:bg-[#E2E7EE] disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>

                            <p className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.1rem] font-bold tabular-nums text-[#1E408A]">
                              {formatPrice(item.price * item.quantity, item.currency)}
                            </p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={clearCart}
                  className="font-sans text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#4B5668] underline-offset-4 hover:text-[#8C3B32] hover:underline"
                >
                  Vider le panier
                </button>
              </div>
            </div>

            {/* Envoi direct en UN message WhatsApp */}
            <div className="space-y-5 lg:col-span-5">
              <div className="rounded-sm border border-[#E2E7EE] bg-white p-6">
                <h2 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.4rem] font-bold text-[#0F1A2B]">
                  Commander sur WhatsApp
                </h2>
                <p className="mt-1 font-sans text-[13px] text-[#4B5668]">
                  Ces champs sont <strong className="font-semibold text-[#0F1A2B]">facultatifs</strong> : ils sont simplement ajoutés à votre message WhatsApp.
                </p>

                <div className="mt-5 space-y-4">
                  <Input
                    label="Votre prénom / nom (facultatif)"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex : Junior"
                  />

                  <Input
                    label="Quartier / Ville (facultatif)"
                    value={quartier}
                    onChange={(e) => setQuartier(e.target.value)}
                    placeholder="Ex : Haie Vive, Akpakpa, Fidjrossè…"
                  />

                  <Textarea
                    label="Précision pour la commande (facultatif)"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Heure souhaitée de livraison, question sur une coupe…"
                  />
                </div>

                {/* Total */}
                <div className="mt-6 flex items-baseline justify-between border-t border-[#E2E7EE] pt-4">
                  <span className="font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#4B5668]">
                    Total estimé
                  </span>
                  <span className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.8rem] font-bold tabular-nums text-[#0F1A2B]">
                    {formatPrice(subtotal, currency)}
                  </span>
                </div>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 flex h-[54px] w-full items-center justify-center gap-2.5 rounded-sm bg-[#167A56] px-6 font-sans text-[12px] font-semibold uppercase tracking-[0.13em] text-white transition-colors hover:bg-[#116144]"
                >
                  <MessageCircle className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                  <span>Envoyer ma commande sur WhatsApp</span>
                </a>

                <div className="mt-4 flex items-start gap-2.5 rounded-sm border border-[#E2E7EE] bg-[#F5F7FA] p-3 font-sans text-[12px] leading-relaxed text-[#4B5668]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#167A56]" aria-hidden="true" />
                  <span>
                    Aucun compte à créer et aucun paiement demandé sur le site. Réponse rapide sur WhatsApp au <strong className="text-[#0F1A2B]">+229 99 99 91 01</strong> pour confirmer le stock et la livraison.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
