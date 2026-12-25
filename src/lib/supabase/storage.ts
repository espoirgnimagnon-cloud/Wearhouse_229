import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { UPLOAD_LIMITS } from "@/lib/constants";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import type { DataSourceKind } from "@/types";

export const ALLOWED_STORAGE_BUCKETS = [
  "product-images",
  "product-models-3d",
  "collection-covers",
  "brand-assets",
  "fabric-textures",
] as const;

export type AllowedStorageBucket = (typeof ALLOWED_STORAGE_BUCKETS)[number];

export type UploadKind = "image" | "model3d";

export interface ValidatedUploadFile {
  kind: UploadKind;
  extension: string;
  mimeType: string;
  safeFilename: string;
  sizeBytes: number;
}

export interface StorageUploadResult {
  url: string;
  path: string;
  bucket: AllowedStorageBucket;
  sizeBytes: number;
  mimeType: string;
  kind: UploadKind;
  source: DataSourceKind;
  warning?: string;
}

const IMAGE_EXTENSIONS = new Set<string>([".jpg", ".jpeg", ".png", ".webp", ".avif"]);
const MODEL_EXTENSIONS = new Set<string>([".glb", ".gltf"]);

const IMAGE_MIMES = new Set<string>(UPLOAD_LIMITS.image.acceptedMimeTypes);
const MODEL_MIMES = new Set<string>(UPLOAD_LIMITS.model3d.acceptedMimeTypes);

const EXTENSION_DEFAULT_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
};

function sanitizeBaseName(originalName: string): string {
  const base = path.basename(originalName, path.extname(originalName));
  const cleaned = base
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || "asset";
}

function sanitizeFolder(folder?: string): string {
  if (!folder) return "";
  return folder
    .split("/")
    .map((segment) =>
      segment
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, "")
        .slice(0, 32),
    )
    .filter(Boolean)
    .join("/");
}

/**
 * Valide strictement l'extension, le type MIME et la taille d'un fichier téléversé.
 * Refuse tout format non listé (.jpg/.jpeg/.png/.webp/.avif/.glb/.gltf).
 */
export function validateUploadFile(file: File): {
  ok: true;
  data: ValidatedUploadFile;
} | {
  ok: false;
  message: string;
} {
  if (!file || file.size === 0) {
    return { ok: false, message: "Le fichier sélectionné est vide." };
  }

  const ext = path.extname(file.name).toLowerCase();
  const isImage = IMAGE_EXTENSIONS.has(ext);
  const isModel = MODEL_EXTENSIONS.has(ext);

  if (!isImage && !isModel) {
    return {
      ok: false,
      message:
        "Format de fichier non autorisé. Extensions acceptées : .jpg, .jpeg, .png, .webp, .avif, .glb, .gltf.",
    };
  }

  const kind: UploadKind = isModel ? "model3d" : "image";
  const maxBytes =
    kind === "model3d" ? UPLOAD_LIMITS.model3d.maxBytes : UPLOAD_LIMITS.image.maxBytes;

  if (file.size > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      message: `Le fichier dépasse la limite autorisée de ${limitMb} Mo.`,
    };
  }

  const declaredMime = file.type?.toLowerCase().trim() || "";
  const allowedMimes = kind === "model3d" ? MODEL_MIMES : IMAGE_MIMES;
  const resolvedMime =
    declaredMime && allowedMimes.has(declaredMime)
      ? declaredMime
      : EXTENSION_DEFAULT_MIME[ext];

  if (declaredMime && !allowedMimes.has(declaredMime)) {
    // Certains navigateurs envoient un MIME vide ou octet-stream pour .glb/.gltf
    if (!(kind === "model3d" && declaredMime === "")) {
      return {
        ok: false,
        message: `Type MIME non autorisé (${declaredMime}) pour l'extension ${ext}.`,
      };
    }
  }

  const uniqueSuffix = crypto.randomBytes(6).toString("hex");
  const safeFilename = `${sanitizeBaseName(file.name)}-${uniqueSuffix}${ext}`;

  return {
    ok: true,
    data: {
      kind,
      extension: ext,
      mimeType: resolvedMime,
      safeFilename,
      sizeBytes: file.size,
    },
  };
}

/**
 * Téléverse un fichier validé vers Supabase Storage si configuré,
 * ou vers `public/uploads/<bucket>/` en mode démonstration local.
 */
export async function uploadValidatedAsset(params: {
  file: File;
  bucket?: AllowedStorageBucket;
  folder?: string;
}): Promise<StorageUploadResult> {
  const validation = validateUploadFile(params.file);
  if (!validation.ok) {
    throw new Error(validation.message);
  }

  const { kind, mimeType, safeFilename, sizeBytes } = validation.data;
  const bucket: AllowedStorageBucket =
    params.bucket && ALLOWED_STORAGE_BUCKETS.includes(params.bucket)
      ? params.bucket
      : kind === "model3d"
        ? "product-models-3d"
        : "product-images";

  const cleanFolder = sanitizeFolder(params.folder);
  const objectPath = cleanFolder ? `${cleanFolder}/${safeFilename}` : safeFilename;
  const buffer = Buffer.from(await params.file.arrayBuffer());

  // Tentative via Supabase Storage (client admin si dispo, sinon client SSR authentifié)
  const supabase =
    createSupabaseAdminClient() ?? (await createSupabaseServerClient());

  if (supabase) {
    const { error } = await supabase.storage.from(bucket).upload(objectPath, buffer, {
      contentType: mimeType,
      upsert: true,
    });

    if (error) {
      throw new Error(`Échec du téléversement Supabase Storage : ${error.message}`);
    }

    const { data: publicUrlData } = supabase.storage.from(bucket).getPublicUrl(objectPath);

    return {
      url: publicUrlData.publicUrl,
      path: objectPath,
      bucket,
      sizeBytes,
      mimeType,
      kind,
      source: "supabase",
    };
  }

  // Fallback transparent en mode démonstration local (hors serverless readonly)
  const relativeDir = path.join("uploads", bucket, ...(cleanFolder ? cleanFolder.split("/") : []));
  const targetDir = path.join(process.cwd(), "public", relativeDir);
  await mkdir(targetDir, { recursive: true });
  await writeFile(path.join(targetDir, safeFilename), buffer);

  const webPath = `/${relativeDir.replaceAll("\\", "/")}/${safeFilename}`;

  return {
    url: webPath,
    path: objectPath,
    bucket,
    sizeBytes,
    mimeType,
    kind,
    source: "demo",
    warning:
      "Fichier enregistré localement en mode démonstration. Configurez Supabase Storage pour un hébergement persistant en production.",
  };
}
