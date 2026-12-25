import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/admin-session";
import { createAppointment, getAppointments } from "@/lib/data/repository";
import { createAppointmentSchema, formatZodErrors } from "@/lib/validation/schemas";

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const result = await getAppointments();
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
    const message = error instanceof Error ? error.message : "Erreur lors de la lecture des rendez-vous.";
    return NextResponse.json(
      { ok: false, error: { code: "APPOINTMENTS_FETCH_FAILED", message } },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createAppointmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Les informations du rendez-vous sont invalides.",
            details: formatZodErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    // Statut initial STRICTEMENT "pending" (en attente de validation du vendeur).
    const result = await createAppointment(parsed.data);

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
    const message = error instanceof Error ? error.message : "Impossible d'enregistrer la demande de rendez-vous.";
    return NextResponse.json(
      { ok: false, error: { code: "APPOINTMENT_CREATE_FAILED", message } },
      { status: 500 },
    );
  }
}
