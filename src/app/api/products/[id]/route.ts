import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, requireAdminSession } from "@/lib/auth/admin-session";
import {
  deleteProduct,
  getProductById,
  updateProduct,
} from "@/lib/data/repository";
import { formatZodErrors, updateProductSchema } from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const session = await getAdminSession();
    const result = await getProductById(id, {
      includeInactive: Boolean(session),
    });

    if (!result.data) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Produit introuvable." },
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
    const message = error instanceof Error ? error.message : "Erreur lors de la lecture du produit.";
    return NextResponse.json(
      { ok: false, error: { code: "PRODUCT_FETCH_FAILED", message } },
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
    const parsed = updateProductSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Les modifications du produit sont invalides.",
            details: formatZodErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await updateProduct(id, parsed.data);
    if (!result.data) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Produit introuvable." },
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
    const message = error instanceof Error ? error.message : "Impossible de mettre à jour le produit.";
    return NextResponse.json(
      { ok: false, error: { code: "PRODUCT_UPDATE_FAILED", message } },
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
    const result = await deleteProduct(id);

    if (!result.data) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Produit introuvable." },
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
    const message = error instanceof Error ? error.message : "Impossible de supprimer le produit.";
    return NextResponse.json(
      { ok: false, error: { code: "PRODUCT_DELETE_FAILED", message } },
      { status: 500 },
    );
  }
}
