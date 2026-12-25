import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-session";
import { isSupabaseConfigured } from "@/lib/config";

export async function GET() {
  try {
    const session = await getAdminSession();
    return NextResponse.json({
      ok: true,
      data: {
        authenticated: Boolean(session),
        session,
      },
      meta: {
        source: isSupabaseConfigured() ? "supabase" : "demo",
        warning: !isSupabaseConfigured()
          ? "Authentification locale en mode démonstration."
          : undefined,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur lors de la vérification de session.";
    return NextResponse.json(
      { ok: false, error: { code: "SESSION_CHECK_FAILED", message } },
      { status: 500 },
    );
  }
}
