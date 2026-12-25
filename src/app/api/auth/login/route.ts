import { NextRequest, NextResponse } from "next/server";
import {
  attachDemoSessionCookie,
  authenticateAdmin,
} from "@/lib/auth/admin-session";
import { isSupabaseConfigured } from "@/lib/config";
import { adminLoginSchema, formatZodErrors } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = adminLoginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Veuillez saisir un e-mail et un mot de passe valides.",
            details: formatZodErrors(parsed.error),
          },
          meta: {
            source: isSupabaseConfigured() ? "supabase" : "demo",
          },
        },
        { status: 400 },
      );
    }

    const result = await authenticateAdmin(parsed.data);

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: result.code,
            message: result.message,
          },
          meta: {
            source: isSupabaseConfigured() ? "supabase" : "demo",
          },
        },
        { status: result.status },
      );
    }

    const response = NextResponse.json({
      ok: true,
      data: { session: result.session },
      meta: {
        source: result.mode,
        warning:
          result.mode === "demo"
            ? "Session administrateur locale (mode démonstration). Connectez Supabase Auth pour la production."
            : undefined,
      },
    });

    if (result.mode === "demo") {
      attachDemoSessionCookie(response, result.session);
    }

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur lors de la connexion administrateur.";
    return NextResponse.json(
      { ok: false, error: { code: "LOGIN_FAILED", message } },
      { status: 500 },
    );
  }
}
