import { NextResponse } from "next/server";
import {
  clearDemoSessionCookie,
  signOutAdmin,
} from "@/lib/auth/admin-session";
import { isSupabaseConfigured } from "@/lib/config";

export async function POST() {
  try {
    await signOutAdmin();
    const response = NextResponse.json({
      ok: true,
      data: { signedOut: true },
      meta: {
        source: isSupabaseConfigured() ? "supabase" : "demo",
      },
    });
    clearDemoSessionCookie(response);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur lors de la déconnexion.";
    return NextResponse.json(
      { ok: false, error: { code: "LOGOUT_FAILED", message } },
      { status: 500 },
    );
  }
}
