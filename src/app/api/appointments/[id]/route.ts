import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/admin-session";
import {
  getAppointmentById,
  updateAppointmentStatus,
} from "@/lib/data/repository";
import {
  formatZodErrors,
  updateAppointmentStatusSchema,
} from "@/lib/validation/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const result = await getAppointmentById(id);

    if (!result.data) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Rendez-vous introuvable." },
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
    const message = error instanceof Error ? error.message : "Erreur lecture rendez-vous.";
    return NextResponse.json(
      { ok: false, error: { code: "APPOINTMENT_FETCH_FAILED", message } },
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
    const parsed = updateAppointmentStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Mise à jour du rendez-vous invalide.",
            details: formatZodErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await updateAppointmentStatus(id, parsed.data);
    if (!result.data) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Rendez-vous introuvable." },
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
    const message = error instanceof Error ? error.message : "Impossible de mettre à jour le rendez-vous.";
    return NextResponse.json(
      { ok: false, error: { code: "APPOINTMENT_UPDATE_FAILED", message } },
      { status: 500 },
    );
  }
}
