import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/admin-session";
import { createContactMessage, getContactMessages } from "@/lib/data/repository";
import {
  createContactMessageSchema,
  formatZodErrors,
} from "@/lib/validation/schemas";

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const result = await getContactMessages();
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
    const message = error instanceof Error ? error.message : "Erreur lecture messages.";
    return NextResponse.json(
      { ok: false, error: { code: "MESSAGES_FETCH_FAILED", message } },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createContactMessageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Les informations du message sont invalides.",
            details: formatZodErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await createContactMessage(parsed.data);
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
    const message = error instanceof Error ? error.message : "Impossible d'enregistrer votre message.";
    return NextResponse.json(
      { ok: false, error: { code: "MESSAGE_CREATE_FAILED", message } },
      { status: 500 },
    );
  }
}
