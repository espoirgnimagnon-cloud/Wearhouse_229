import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/admin-session";
import { getStoreSettings, updateStoreSettings } from "@/lib/data/repository";
import {
  formatZodErrors,
  updateStoreSettingsSchema,
} from "@/lib/validation/schemas";

export async function GET() {
  try {
    const result = await getStoreSettings();
    return NextResponse.json({
      ok: true,
      data: result.data,
      meta: {
        source: result.source,
        warning: result.warning,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur lecture paramètres boutique.";
    return NextResponse.json(
      { ok: false, error: { code: "SETTINGS_FETCH_FAILED", message } },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = updateStoreSettingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Les paramètres de la boutique sont invalides.",
            details: formatZodErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await updateStoreSettings(parsed.data);
    return NextResponse.json({
      ok: true,
      data: result.data,
      meta: {
        source: result.source,
        warning: result.warning,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de mettre à jour les paramètres.";
    return NextResponse.json(
      { ok: false, error: { code: "SETTINGS_UPDATE_FAILED", message } },
      { status: 500 },
    );
  }
}
