import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isProduction, isSupabaseConfigured } from "@/lib/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AdminRole, AdminSession } from "@/types";

export const ADMIN_SESSION_COOKIE = "mv_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 heures

declare global {
  var __mvEphemeralSessionSecret: string | undefined;
}

function getSigningSecret(): string {
  const envSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!globalThis.__mvEphemeralSessionSecret) {
    globalThis.__mvEphemeralSessionSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalThis.__mvEphemeralSessionSecret;
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(payloadB64)
    .digest("base64url");
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function encodeDemoSession(session: AdminSession): string {
  const payload = Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
  const signature = signPayload(payload);
  return `${payload}.${signature}`;
}

function decodeDemoSession(token: string | undefined): AdminSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, receivedSig] = parts;
  if (!payloadB64 || !receivedSig) return null;

  const expectedSig = signPayload(payloadB64);
  if (!safeEqualString(receivedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    ) as AdminSession;

    if (!parsed?.id || !parsed?.email || !parsed?.expiresAt) {
      return null;
    }

    if (Date.now() > new Date(parsed.expiresAt).getTime()) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function attachDemoSessionCookie(response: NextResponse, session: AdminSession): void {
  const token = encodeDemoSession(session);
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearDemoSessionCookie(response: NextResponse): void {
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: 0,
  });
}

/**
 * Lit et valide la session admin courante :
 * - Si Supabase est configuré : vérifie `supabase.auth.getUser()` ET `profiles.role === 'admin'` (ou `'owner'`).
 * - Sinon (mode démonstration local) : vérifie le cookie HTTP-only signé HMAC.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, created_at")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return null;
    }

    const allowedRoles = new Set<string>(["admin", "owner", "editor"]);
    if (!allowedRoles.has(profile.role)) {
      return null;
    }

    const now = Date.now();
    return {
      id: profile.id,
      email: profile.email || user.email || "",
      name: profile.full_name || "Administrateur",
      role: profile.role as AdminRole,
      authMode: "supabase",
      createdAt: profile.created_at || new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    };
  }

  // Mode démonstration local (hors Supabase)
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return decodeDemoSession(token);
}

/**
 * Protège un Route Handler admin.
 * Retourne soit la session valide, soit une NextResponse 401 prête à renvoyer.
 */
export async function requireAdminSession(): Promise<
  | { ok: true; session: AdminSession }
  | { ok: false; response: NextResponse }
> {
  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Accès administrateur requis. Veuillez vous connecter.",
          },
          meta: {
            source: isSupabaseConfigured() ? "supabase" : "demo",
          },
        },
        { status: 401 },
      ),
    };
  }

  return { ok: true, session };
}

/**
 * Authentifie un administrateur via Supabase Auth (si configuré)
 * ou via les variables d'environnement locales (`DEMO_ADMIN_EMAIL` / `DEMO_ADMIN_PASSWORD`).
 * Aucun mot de passe n'est jamais codé en dur.
 */
export async function authenticateAdmin(params: {
  email: string;
  password: string;
}): Promise<
  | { ok: true; session: AdminSession; mode: "supabase" | "demo" }
  | { ok: false; code: string; message: string; status: number }
> {
  const normalizedEmail = params.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return {
        ok: false,
        code: "SUPABASE_UNAVAILABLE",
        message: "Impossible d'initialiser le client Supabase.",
        status: 500,
      };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: params.password,
    });

    if (error || !data.user) {
      return {
        ok: false,
        code: "INVALID_CREDENTIALS",
        message: "Identifiants incorrects.",
        status: 401,
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, created_at")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profileError || !profile || !["admin", "owner", "editor"].includes(profile.role)) {
      await supabase.auth.signOut();
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "Ce compte ne dispose pas des droits d'administration.",
        status: 403,
      };
    }

    const now = Date.now();
    return {
      ok: true,
      mode: "supabase",
      session: {
        id: profile.id,
        email: profile.email || data.user.email || normalizedEmail,
        name: profile.full_name || "Administrateur",
        role: profile.role as AdminRole,
        authMode: "supabase",
        createdAt: profile.created_at || new Date(now).toISOString(),
        expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
      },
    };
  }

  // Mode démonstration local : exige DEMO_ADMIN_PASSWORD dans l'environnement
  const configuredPassword = process.env.DEMO_ADMIN_PASSWORD?.trim();
  const configuredEmail = (
    process.env.DEMO_ADMIN_EMAIL?.trim() || "admin@maison-velin.local"
  ).toLowerCase();

  if (!configuredPassword) {
    return {
      ok: false,
      code: "DEMO_AUTH_NOT_CONFIGURED",
      message:
        "Authentification démo non configurée. Définissez DEMO_ADMIN_PASSWORD (et optionnellement DEMO_ADMIN_EMAIL et ADMIN_SESSION_SECRET) dans .env.local, ou connectez Supabase.",
      status: 503,
    };
  }

  const emailMatches = safeEqualString(normalizedEmail, configuredEmail);
  const passwordMatches = safeEqualString(params.password, configuredPassword);

  if (!emailMatches || !passwordMatches) {
    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      message: "Identifiants administrateur incorrects.",
      status: 401,
    };
  }

  const now = Date.now();
  return {
    ok: true,
    mode: "demo",
    session: {
      id: "demo-admin",
      email: configuredEmail,
      name: "Administrateur (Démo)",
      role: "admin",
      authMode: "demo",
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    },
  };
}

export async function signOutAdmin(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  }
}
