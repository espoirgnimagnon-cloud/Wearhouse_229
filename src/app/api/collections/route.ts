import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/admin-session";
import { createCollection, getCollections } from "@/lib/data/repository";
import { createCollectionSchema, formatZodErrors } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  try {
    const includeInactiveParam =
      request.nextUrl.searchParams.get("includeInactive") === "true";

    let includeInactive = false;
    if (includeInactiveParam) {
      const auth = await requireAdminSession();
      includeInactive = auth.ok;
    }

    const result = await getCollections({ includeInactive });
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
    const message = error instanceof Error ? error.message : "Erreur lors de la lecture des collections.";
    return NextResponse.json(
      { ok: false, error: { code: "COLLECTIONS_FETCH_FAILED", message } },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = createCollectionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Les données de la collection sont invalides.",
            details: formatZodErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await createCollection(parsed.data);
    return NextResponse.json(
      {
        ok: true,
        data: result.data,
        meta: { source: result.source, warning: result.warning },
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de créer la collection.";
    return NextResponse.json(
      { ok: false, error: { code: "COLLECTION_CREATE_FAILED", message } },
      { status: 500 },
    );
  }
}
