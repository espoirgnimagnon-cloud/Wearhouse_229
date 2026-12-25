import { WHATSAPP_OWNER_PHONE } from "@/lib/constants";
import { formatPrice } from "@/lib/utils";
import type { CartItem, CurrencyCode } from "@/types";

const DEFAULT_FALLBACK_WHATSAPP = WHATSAPP_OWNER_PHONE;

/**
 * Nettoie un numéro de téléphone pour construire une URL `https://wa.me/<digits>`.
 */
export function sanitizeWhatsAppNumber(rawNumber: string | undefined | null): string {
  const digits = (rawNumber ?? "").replace(/[^\d]/g, "");
  return digits.length >= 8 ? digits : DEFAULT_FALLBACK_WHATSAPP;
}

/**
 * Construit un lien direct WhatsApp vers Wearhouse_229.
 */
export function buildWhatsAppDirectUrl(
  phone?: string | null,
  message?: string,
): string {
  const cleanPhone = sanitizeWhatsAppNumber(phone);
  const defaultMessage =
    "Bonjour Wearhouse_229, je souhaite avoir des infos sur vos pièces disponibles à Cotonou.";
  const text = encodeURIComponent((message ?? defaultMessage).trim());
  return `https://wa.me/${cleanPhone}?text=${text}`;
}

export interface WhatsAppProductParams {
  whatsappNumber: string;
  productName: string;
  sku: string;
  price: number;
  currency?: CurrencyCode;
  size?: string;
  color?: string;
  quantity?: number;
  productUrl?: string;
  inquiryType?: "info" | "order" | "visit";
  customNote?: string;
}

/**
 * Construit un lien WhatsApp pré-rempli pour une pièce Wearhouse_229.
 * Les prix sont déjà stockés en FCFA (XOF) : aucune reconversion n'est effectuée.
 */
export function buildWhatsAppProductUrl(params: WhatsAppProductParams): string {
  const phone = sanitizeWhatsAppNumber(params.whatsappNumber);
  const qty = Math.max(1, Math.floor(params.quantity ?? 1));
  const currency: CurrencyCode = params.currency ?? "XOF";

  const intro =
    params.inquiryType === "visit"
      ? "Bonjour Wearhouse_229, je souhaite voir cette pièce à Cotonou :"
      : params.inquiryType === "info"
        ? "Bonjour Wearhouse_229, j'aimerais des infos sur cette pièce :"
        : "Bonjour Wearhouse_229, je souhaite commander :";

  const lines = [
    intro,
    "",
    `• Pièce : ${params.productName}`,
    `• Référence : ${params.sku}`,
    `• Prix unitaire : ${formatPrice(params.price, currency)}`,
  ];

  if (params.color) {
    lines.push(`• Couleur : ${params.color}`);
  }
  if (params.size) {
    lines.push(`• Taille : ${params.size}`);
  }
  lines.push(`• Quantité : ${qty}`);

  if (qty > 1) {
    lines.push(`• Total estimé : ${formatPrice(params.price * qty, currency)}`);
  }

  if (params.productUrl) {
    lines.push(`• Lien : ${params.productUrl}`);
  }

  if (params.customNote?.trim()) {
    lines.push("", `Précision : ${params.customNote.trim()}`);
  }

  lines.push(
    "",
    "Merci de me confirmer la disponibilité et les modalités de livraison (Cotonou / Bénin).",
  );

  const text = encodeURIComponent(lines.join("\n"));
  return `https://wa.me/${phone}?text=${text}`;
}

export interface WhatsAppCartParams {
  whatsappNumber: string;
  items: Pick<
    CartItem,
    "name" | "sku" | "price" | "currency" | "quantity" | "sizeCode" | "colorName"
  >[];
  orderReference?: string;
  customerName?: string;
  customerCity?: string;
  notes?: string;
  currency?: CurrencyCode;
}

/**
 * Construit un lien WhatsApp récapitulatif pour l'ensemble du panier Wearhouse_229.
 * Les prix sont déjà stockés en FCFA (XOF) : aucune reconversion n'est effectuée.
 */
export function buildWhatsAppCartUrl(params: WhatsAppCartParams): string {
  const phone = sanitizeWhatsAppNumber(params.whatsappNumber);
  const currency: CurrencyCode = params.currency ?? params.items[0]?.currency ?? "XOF";

  const lines: string[] = [
    params.orderReference
      ? `Bonjour Wearhouse_229, je vous envoie ma commande (${params.orderReference}) :`
      : "Bonjour Wearhouse_229, je souhaite commander les pièces suivantes :",
    "",
  ];

  let subtotal = 0;

  params.items.forEach((item, index) => {
    const qty = Math.max(1, Math.floor(item.quantity));
    const lineTotal = item.price * qty;
    subtotal += lineTotal;

    const details = [
      item.colorName ? `Couleur: ${item.colorName}` : null,
      item.sizeCode ? `Taille: ${item.sizeCode}` : null,
      `Qté: ${qty}`,
    ]
      .filter(Boolean)
      .join(" | ");

    lines.push(
      `${index + 1}. ${item.name} (${item.sku})`,
      `   ${details} — ${formatPrice(lineTotal, item.currency ?? currency)}`,
    );
  });

  lines.push("", `Total articles : ${formatPrice(subtotal, currency)}`);

  if (params.customerName?.trim()) {
    lines.push(`Nom : ${params.customerName.trim()}`);
  }
  if (params.customerCity?.trim()) {
    lines.push(`Quartier / Ville : ${params.customerCity.trim()}`);
  }
  if (params.notes?.trim()) {
    lines.push(`Note : ${params.notes.trim()}`);
  }

  lines.push(
    "",
    "Pouvez-vous me confirmer la disponibilité, les frais de livraison et l'heure de passage ?",
  );

  const text = encodeURIComponent(lines.join("\n"));
  return `https://wa.me/${phone}?text=${text}`;
}
