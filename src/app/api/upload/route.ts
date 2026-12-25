import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/admin-session";
import {
  uploadValidatedAsset,
  validateUploadFile,
  type AllowedStorageBucket,
} from "@/lib/supabase/storage";
import { formatZodErrors, uploadMetaSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    const formData = await request.formData();
    const fileEntry = formData.get("file");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "MISSING_FILE",
            message: "Aucun fichier fourni dans le champ 'file'.",
          },
        },
        { status: 400 },
      );
    }

    const rawBucket = formData.get("bucket");
    const rawFolder = formData.get("folder");

    const metaParsed = uploadMetaSchema.safeParse({
      bucket: typeof rawBucket === "string" && rawBucket.trim() ? rawBucket.trim() : undefined,
      folder: typeof rawFolder === "string" && rawFolder.trim() ? rawFolder.trim() : undefined,
    });

    if (!metaParsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Métadonnées d'upload invalides.",
            details: formatZodErrors(metaParsed.error),
          },
        },
        { status: 400 },
      );
    }

    const fileCheck = validateUploadFile(fileEntry);
    if (!fileCheck.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INVALID_FILE",
            message: fileCheck.message,
          },
        },
        { status: 400 },
      );
    }

    const result = await uploadValidatedAsset({
      file: fileEntry,
      bucket: metaParsed.data.bucket as AllowedStorageBucket | undefined,
      folder: metaParsed.data.folder,
    });

    return NextResponse.json(
      {
        ok: true,
        data: result,
        meta: {
          source: result.source,
          warning: result.warning,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Échec du téléversement du fichier.";
    return NextResponse.json(
      { ok: false, error: { code: "UPLOAD_FAILED", message } },
      { status: 500 },
    );
  }
}
