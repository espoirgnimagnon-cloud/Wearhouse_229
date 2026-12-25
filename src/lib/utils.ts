/**
 * Utilitaires purs et strictement typés partagés entre client et serveur.
 */

import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { CURRENCIES, DEFAULT_CURRENCY } from "@/lib/constants";
import type { CurrencyCode } from "@/types";

/**
 * Fusionne proprement des classes Tailwind CSS avec résolution des conflits.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formate un montant selon la devise cible (EUR ou XOF).
 * Ne convertit pas implicitement : le montant doit déjà être dans la devise passée,
 * sauf si `convertFromEur` est activé explicitement.
 */
export function formatPrice(
  amount: number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  options?: { convertFromEur?: boolean; showFreeLabel?: boolean },
): string {
  if (options?.showFreeLabel && amount === 0) {
    return "Offerte";
  }

  const meta = CURRENCIES[currency] ?? CURRENCIES[DEFAULT_CURRENCY];
  const value = options?.convertFromEur ? amount * meta.rateFromEur : amount;
  const safeValue = Number.isFinite(value) ? value : 0;

  if (currency === "XOF") {
    const rounded = Math.round(safeValue);
    const formatted = new Intl.NumberFormat(meta.locale, {
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    }).format(rounded);
    return `${formatted}\u00A0${meta.symbol}`;
  }

  return new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency: meta.code,
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  }).format(safeValue);
}

/**
 * Convertit une chaîne (accentuée ou non) en slug URL propre.
 */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Génère une référence lisible unique pour commandes et rendez-vous.
 * Exemple : `W229-CMD-202612-8F3K2A`.
 */
export function generateReference(prefix = "W229"): string {
  const cleanPrefix = prefix
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8) || "W229";
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  let token = "";
  if (typeof globalThis.crypto !== "undefined" && "getRandomValues" in globalThis.crypto) {
    const bytes = new Uint8Array(6);
    globalThis.crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      token += alphabet[byte % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i += 1) {
      token += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }

  return `${cleanPrefix}-${year}${month}-${token}`;
}

/**
 * Borne une valeur numérique entre `min` et `max`.
 */
export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (min > max) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * Parse une chaîne JSON sans jamais lever d'exception.
 */
export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Validation pragmatique et stricte d'une adresse e-mail.
 */
export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}
