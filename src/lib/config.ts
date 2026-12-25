/**
 * Helpers d'environnement sûrs côté client et côté serveur.
 * RÈGLE DE SÉCURITÉ : aucune clé secrète (service role, secret JWT, mot de passe)
 * ne doit jamais être exposée au bundle client ni retournée par ces helpers.
 */

import { DEFAULT_CURRENCY } from "@/lib/constants";
import type { CurrencyCode } from "@/types";

const DEFAULT_SITE_URL = "http://localhost:3000";

function normalizeEnv(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Indique si les variables publiques Supabase minimales sont renseignées.
 * Utilisable côté client et côté serveur.
 */
export function isSupabaseConfigured(): boolean {
  const url = normalizeEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = normalizeEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (!url || !anonKey) return false;

  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Retourne l'URL publique du site sans slash final.
 * Garantit une URL valide en local, en preview Vercel et en production.
 */
export function getSiteUrl(): string {
  const raw =
    normalizeEnv(process.env.NEXT_PUBLIC_SITE_URL) ??
    (normalizeEnv(process.env.VERCEL_PROJECT_PRODUCTION_URL)
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()}`
      : undefined) ??
    (normalizeEnv(process.env.VERCEL_URL)
      ? `https://${process.env.VERCEL_URL?.trim()}`
      : undefined) ??
    DEFAULT_SITE_URL;

  try {
    const parsed = new URL(raw);
    return parsed.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/**
 * Retourne la devise par défaut configurée via l'environnement public.
 */
export function getConfiguredCurrency(): CurrencyCode {
  const raw = normalizeEnv(process.env.NEXT_PUBLIC_DEFAULT_CURRENCY)?.toUpperCase();
  return raw === "XOF" ? "XOF" : DEFAULT_CURRENCY;
}

/**
 * Indique si un indice de connexion de démonstration doit être affiché sur
 * l'écran admin. Retourne uniquement un message non sensible — jamais de mot
 * de passe ni de clé secrète.
 */
export function getAdminDemoHint(): string | null {
  if (isSupabaseConfigured()) {
    return null;
  }

  return "Mode démonstration actif : connectez-vous avec les identifiants démo définis dans votre configuration locale (.env.local) ou connectez Supabase pour activer l'authentification persistante.";
}

/**
 * Retourne l'URL publique Supabase si elle est configurée et valide.
 * Ne retourne aucune clé secrète.
 */
export function getPublicSupabaseUrl(): string | null {
  if (!isSupabaseConfigured()) return null;
  return normalizeEnv(process.env.NEXT_PUBLIC_SUPABASE_URL) ?? null;
}

/**
 * Retourne le hostname de Supabase Storage pour les vérifications côté client.
 */
export function getSupabaseHostname(): string | null {
  const url = getPublicSupabaseUrl();
  if (!url) return null;
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

/**
 * Indique si le mode exécution courant est la production.
 */
export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}
