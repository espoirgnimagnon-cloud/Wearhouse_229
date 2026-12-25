import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/admin-session";
import { getOrderById, updateOrderStatus } from "@/lib/data/repository";
import { formatZodErrors, updateOrderStatusSchema } from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const result = await getOrderById(id);

    if (!result.data) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Commande introuvable." },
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
    const message = error instanceof Error ? error.message : "Erreur lecture commande.";
    return NextResponse.json(
      { ok: false, error: { code: "ORDER_FETCH_FAILED", message } },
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
    const parsed = updateOrderStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Mise à jour de commande invalide.",
            details: formatZodErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await updateOrderStatus(id, parsed.data);
    if (!result.data) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Commande introuvable." },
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
    const message = error instanceof Error ? error.message : "Impossible de mettre à jour la commande.";
    return NextResponse.json(
      { ok: false, error: { code: "ORDER_UPDATE_FAILED", message } },
      { status: 500 },
    );
  }
}
