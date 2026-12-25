import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/admin-session";
import { createOrder, getOrders } from "@/lib/data/repository";
import { createOrderSchema, formatZodErrors } from "@/lib/validation/schemas";

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const result = await getOrders();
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
    const message = error instanceof Error ? error.message : "Erreur lors de la lecture des commandes.";
    return NextResponse.json(
      { ok: false, error: { code: "ORDERS_FETCH_FAILED", message } },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Les informations de commande sont invalides.",
            details: formatZodErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    // Les prix et totaux sont toujours recalculés côté serveur depuis le catalogue.
    // Statut initial garanti : "pending" / paymentStatus : "unpaid" (aucun faux paiement).
    const result = await createOrder(parsed.data);

    return NextResponse.json(
      {
        ok: true,
        data: result.data,
        meta: {
          source: result.source,
          warning: result.warning,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible d'enregistrer la commande.";
    const isClientError =
      message.includes("introuvable") || message.includes("indisponible");
    return NextResponse.json(
      { ok: false, error: { code: "ORDER_CREATE_FAILED", message } },
      { status: isClientError ? 400 : 500 },
    );
  }
}
