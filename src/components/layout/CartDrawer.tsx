"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { Drawer } from "@/components/ui";
import { ROUTES } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import { buildWhatsAppCartUrl, sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import { useCartStore } from "@/store/cart-store";
import type { StoreSettings } from "@/types";

export interface CartDrawerProps {
  settings: StoreSettings;
}

const WHATSAPP_FALLBACK = "22999999101";
const emptySubscribe = () => () => {};

function resolveWhatsAppNumber(raw?: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits || digits === "33600000000") return WHATSAPP_FALLBACK;
  return digits;
}

export function CartDrawer({ settings }: CartDrawerProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const items = useCartStore((s) => s.items);
  const isOpen = useCartStore((s) => s.isOpen);
  const setOpen = useCartStore((s) => s.setOpen);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const getSubtotal = useCartStore((s) => s.getSubtotal);
  const getItemCount = useCartStore((s) => s.getItemCount);

  if (!mounted) return null;

  const subtotal = getSubtotal();
  const count = getItemCount();
  const currency = items[0]?.currency ?? "XOF";
  const whatsappUrl = buildWhatsAppCartUrl({
    whatsappNumber: resolveWhatsAppNumber(settings.whatsappNumber),
    items,
    currency,
  });

  return (
    <Drawer
      open={isOpen}
      onClose={() => setOpen(false)}
      title="Votre panier"
      subtitle={
        count === 0
          ? "Aucune pièce sélectionnée"
          : `${count} pièce${count > 1 ? "s" : ""} prête${count > 1 ? "s" : ""} à commander`
      }
      side="right"
      size="md"
      footer={
        items.length > 0 ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-baseline justify-between">
                <span className="font-sans text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#4B5668]">
                  Total estimé
                </span>
                <span className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.45rem] font-bold tabular-nums text-[#0F1A2B]">
                  {formatPrice(subtotal, currency)}
                </span>
              </div>
              <p className="font-sans text-[11.5px] text-[#4B5668]">
                Aucun compte requis · Confirmation de stock, taille et livraison directement sur WhatsApp (+229 99 99 91 01).
              </p>
            </div>

            <div className="space-y-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-[#167A56] px-5 font-sans text-[11.5px] font-semibold uppercase tracking-[0.13em] text-white transition-colors hover:bg-[#116144]"
              >
                <MessageCircle className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                Commander sur WhatsApp
              </a>

              <Link
                href={ROUTES.cart}
                onClick={() => setOpen(false)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-sm border border-[#0F1A2B] bg-white px-5 font-sans text-[11px] font-semibold uppercase tracking-[0.13em] text-[#0F1A2B] transition-colors hover:bg-[#0F1A2B] hover:text-[#F5F7FA]"
              >
                Voir le récapitulatif &amp; préciser mon quartier
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center py-14 text-center">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-sm border border-[#E2E7EE] bg-[#EBEEF3] text-[#4B5668]">
            <ShoppingBag className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h3 className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1.35rem] font-semibold text-[#0F1A2B]">
            Votre panier est vide
          </h3>
          <p className="mt-2 max-w-[270px] font-sans text-[13px] leading-relaxed text-[#4B5668]">
            Ajoutez vos t-shirts (4 000 FCFA) et pantalons (7 000 FCFA) pour tout envoyer en un seul message sur WhatsApp.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href={ROUTES.visualisation}
              onClick={() => setOpen(false)}
              className="inline-flex h-11 items-center justify-center rounded-sm bg-[#0F1A2B] px-5 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F5F7FA] transition-colors hover:bg-[#1E408A]"
            >
              Scène 3D
            </Link>
            <Link
              href={ROUTES.boutique}
              onClick={() => setOpen(false)}
              className="inline-flex h-11 items-center justify-center rounded-sm border border-[#E2E7EE] bg-white px-5 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F1A2B] transition-colors hover:border-[#0F1A2B]"
            >
              Boutique
            </Link>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-[#E2E7EE]">
          {items.map((item) => (
            <li key={item.id} className="flex gap-4 py-4 first:pt-0">
              <Link
                href={ROUTES.productDetail(item.slug)}
                onClick={() => setOpen(false)}
                className="relative h-28 w-[84px] shrink-0 overflow-hidden rounded-sm border border-[#E2E7EE] bg-[#EBEEF3] p-2"
              >
                <div className="relative h-full w-full">
                  <Image
                    src={item.imageUrl}
                    alt={item.name}
                    fill
                    sizes="84px"
                    className="object-contain"
                  />
                </div>
              </Link>

              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={ROUTES.productDetail(item.slug)}
                      onClick={() => setOpen(false)}
                      className="font-[family-name:var(--font-space-grotesk),var(--font-inter),sans-serif] text-[1rem] font-semibold leading-snug text-[#0F1A2B] hover:text-[#1E408A]"
                    >
                      {item.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeItem(item.variantId)}
                      aria-label={`Retirer ${item.name} du panier`}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-[#4B5668] transition-colors hover:bg-[#F3E6E4] hover:text-[#8C3B32]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-[11.5px] text-[#4B5668]">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-[#0F1A2B]/20"
                        style={{ backgroundColor: item.colorHex }}
                        aria-hidden="true"
                      />
                      {item.colorName}
                    </span>
                    <span className="font-semibold text-[#0F1A2B]">
                      Taille {item.sizeCode}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center rounded-sm border border-[#E2E7EE] bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(item.variantId, item.quantity - 1)
                      }
                      aria-label={`Diminuer la quantité de ${item.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center text-[#0F1A2B] transition-colors hover:bg-[#EBEEF3]"
                    >
                      <Minus className="h-3 w-3" strokeWidth={1.9} aria-hidden="true" />
                    </button>
                    <span
                      className="inline-flex min-w-[28px] items-center justify-center font-sans text-[12px] font-semibold tabular-nums text-[#0F1A2B]"
                      aria-live="polite"
                    >
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(item.variantId, item.quantity + 1)
                      }
                      disabled={item.quantity >= (item.maxStock || 99)}
                      aria-label={`Augmenter la quantité de ${item.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center text-[#0F1A2B] transition-colors hover:bg-[#EBEEF3] disabled:opacity-40"
                    >
                      <Plus className="h-3 w-3" strokeWidth={1.9} aria-hidden="true" />
                    </button>
                  </div>

                  <p className="font-sans text-[13px] font-bold tabular-nums text-[#0F1A2B]">
                    {formatPrice(item.price * item.quantity, item.currency)}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}
