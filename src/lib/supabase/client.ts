"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/config";

let browserClient: SupabaseClient | null = null;

/**
 * Retourne le client Supabase navigateur (singleton) ou `null` si Supabase
 * n'est pas configuré dans l'environnement public.
 * Utilise exclusivement la clé publique anon/publishable.
 */
export function createSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (browserClient) {
    return browserClient;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();

  browserClient = createBrowserClient(url, anonKey);
  return browserClient;
}
