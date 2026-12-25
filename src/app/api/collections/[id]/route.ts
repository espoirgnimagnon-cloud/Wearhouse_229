import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, requireAdminSession } from "@/lib/auth/admin-session";
import {
  deleteCollection,
  getCollectionById,
  updateCollection,
} from "@/lib/data/repository";
import { formatZodErrors, updateCollectionSchema } from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const session = await getAdminSession();
    const result = await getCollectionById(id, {
      includeInactive: Boolean(session),
    });

    if (!result.data) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Collection introuvable." },
          meta: { source: result.source, warning: result.warning },
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      data: result.data,
      meta: { source: result.source, warning: result.warning },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur lecture collection.";
    return NextResponse.json(
      { ok: false, error: { code: "COLLECTION_FETCH_FAILED", message } },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateCollectionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Les modifications de la collection sont invalides.",
            details: formatZodErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await updateCollection(id, parsed.data);
    if (!result.data) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Collection introuvable." },
          meta: { source: result.source, warning: result.warning },
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      data: result.data,
      meta: { source: result.source, warning: result.warning },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de modifier la collection.";
    return NextResponse.json(
      { ok: false, error: { code: "COLLECTION_UPDATE_FAILED", message } },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const result = await deleteCollection(id);

    if (!result.data) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Collection introuvable." },
          meta: { source: result.source, warning: result.warning },
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      data: { id, deleted: true },
      meta: { source: result.source, warning: result.warning },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de supprimer la collection.";
    return NextResponse.json(
      { ok: false, error: { code: "COLLECTION_DELETE_FAILED", message } },
      { status: 500 },
    );
  }
}
