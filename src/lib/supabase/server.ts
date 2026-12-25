import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/config";

function assertServerContext(): void {
  if (typeof window !== "undefined") {
    throw new Error("Ce module Supabase serveur ne peut pas être exécuté côté client.");
  }
}

/**
 * Crée un client Supabase SSR lié aux cookies HTTP de la requête courante.
 * Retourne `null` lorsque l'environnement n'est pas encore connecté à Supabase.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  assertServerContext();

  if (!isSupabaseConfigured()) {
    return null;
  }

  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Appelé depuis un Server Component en lecture seule : ignoré en sécurité
          // car le rafraîchissement des tokens passe par le middleware / route handler.
        }
      },
    },
  });
}

/**
 * Crée un client Supabase privilégié (service role) strictement réservé au serveur.
 * Ne doit JAMAIS être exposé au navigateur ni utilisé pour contourner les contrôles métier.
 * Retourne `null` si l'URL Supabase ou SUPABASE_SERVICE_ROLE_KEY ne sont pas renseignées.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  assertServerContext();

  if (!isSupabaseConfigured()) {
    return null;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!serviceKey) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
