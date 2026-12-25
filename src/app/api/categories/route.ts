import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/admin-session";
import { getCategories } from "@/lib/data/repository";

export async function GET(request: NextRequest) {
  try {
    const includeInactiveParam =
      request.nextUrl.searchParams.get("includeInactive") === "true";

    let includeInactive = false;
    if (includeInactiveParam) {
      const auth = await requireAdminSession();
      includeInactive = auth.ok;
    }

    const result = await getCategories({ includeInactive });
    return NextResponse.json({
      ok: true,
      data: result.data,
      meta: {
        source: result.source,
        warning: result.warning,
        count: result.data.length,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur lors de la lecture des catégories.";
    return NextResponse.json(
      { ok: false, error: { code: "CATEGORIES_FETCH_FAILED", message } },
      { status: 500 },
    );
  }
}
