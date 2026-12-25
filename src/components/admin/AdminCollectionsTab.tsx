"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  ExternalLink,
  ImagePlus,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Input,
  Modal,
  Textarea,
} from "@/components/ui";
import { API_ROUTES, ROUTES } from "@/lib/constants";
import { cn, slugify } from "@/lib/utils";
import type { ApiResponse, Collection } from "@/types";

export interface AdminCollectionsTabProps {
  collections: Collection[];
  onCollectionsChange: (collections: Collection[]) => void;
}

interface CollectionFormState {
  name: string;
  slug: string;
  season: string;
  description: string;
  heroImageUrl: string;
  sortOrder: string;
  isFeatured: boolean;
  isActive: boolean;
}

interface UploadPayloadData {
  url: string;
  path: string;
  bucket: string;
  sizeBytes: number;
  mimeType: string;
  kind: "image" | "model3d";
}

function emptyForm(): CollectionFormState {
  return {
    name: "",
    slug: "",
    season: "",
    description: "",
    heroImageUrl: "",
    sortOrder: "0",
    isFeatured: false,
    isActive: true,
  };
}

function toFormState(collection: Collection): CollectionFormState {
  return {
    name: collection.name,
    slug: collection.slug,
    season: collection.season ?? "",
    description: collection.description ?? "",
    heroImageUrl: collection.heroImageUrl ?? "",
    sortOrder: String(collection.sortOrder ?? 0),
    isFeatured: collection.isFeatured,
    isActive: collection.isActive,
  };
}

export function AdminCollectionsTab({
  collections,
  onCollectionsChange,
}: AdminCollectionsTabProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Collection | null>(null);
  const [form, setForm] = useState<CollectionFormState>(emptyForm());
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Collection | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  function showSuccess(message: string) {
    setFeedback(message);
    window.setTimeout(() => setFeedback((prev) => (prev === message ? null : prev)), 3000);
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setSlugTouched(false);
    setFieldErrors({});
    setError(null);
    setModalOpen(true);
  }

  function openEdit(collection: Collection) {
    setEditing(collection);
    setForm(toFormState(collection));
    setSlugTouched(true);
    setFieldErrors({});
    setError(null);
    setModalOpen(true);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setError(null);
    try {
      const response = await fetch(`${API_ROUTES.collections}?includeInactive=true`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as ApiResponse<Collection[]>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Impossible de charger les collections."
        );
        return;
      }
      onCollectionsChange(payload.data);
    } catch {
      setError("Erreur réseau lors de l'actualisation des collections.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleCoverUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bucket", "collection-covers");
      formData.append("folder", "covers");

      const response = await fetch(API_ROUTES.upload, {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as ApiResponse<UploadPayloadData>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Échec du téléversement de l'image."
        );
        return;
      }
      setForm((prev) => ({ ...prev, heroImageUrl: payload.data.url }));
      showSuccess("Image de couverture téléversée.");
    } catch {
      setError("Erreur réseau lors du téléversement de l'image.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});

    const parsedOrder = Number.parseInt(form.sortOrder, 10);
    const body = {
      name: form.name.trim(),
      slug: (form.slug.trim() || slugify(form.name)) || undefined,
      season: form.season.trim() || undefined,
      description: form.description.trim() || undefined,
      heroImageUrl: form.heroImageUrl.trim() || undefined,
      sortOrder: Number.isFinite(parsedOrder) && parsedOrder >= 0 ? parsedOrder : 0,
      isFeatured: form.isFeatured,
      isActive: form.isActive,
    };

    try {
      const endpoint = editing
        ? API_ROUTES.collectionById(editing.id)
        : API_ROUTES.collections;
      const method = editing ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as ApiResponse<Collection>;

      if (!response.ok || !payload.ok) {
        if (!payload.ok) {
          setError(payload.error.message);
          if (payload.error.details) setFieldErrors(payload.error.details);
        } else {
          setError("Enregistrement de la collection impossible.");
        }
        return;
      }

      if (editing) {
        onCollectionsChange(
          collections.map((c) => (c.id === editing.id ? payload.data : c))
        );
        showSuccess(`Collection « ${payload.data.name} » mise à jour.`);
      } else {
        onCollectionsChange([...collections, payload.data]);
        showSuccess(`Collection « ${payload.data.name} » créée.`);
      }
      setModalOpen(false);
    } catch {
      setError("Erreur réseau lors de l'enregistrement de la collection.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleFeatured(collection: Collection) {
    setTogglingId(collection.id);
    setError(null);
    try {
      const response = await fetch(API_ROUTES.collectionById(collection.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFeatured: !collection.isFeatured }),
      });
      const payload = (await response.json()) as ApiResponse<Collection>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Impossible de modifier la mise en avant."
        );
        return;
      }
      onCollectionsChange(
        collections.map((c) => (c.id === collection.id ? payload.data : c))
      );
    } catch {
      setError("Erreur réseau lors de la mise à jour.");
    } finally {
      setTogglingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(API_ROUTES.collectionById(deleteTarget.id), {
        method: "DELETE",
      });
      const payload = (await response.json()) as ApiResponse<{ id: string; deleted: boolean }>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Impossible de supprimer la collection."
        );
        return;
      }
      onCollectionsChange(collections.filter((c) => c.id !== deleteTarget.id));
      showSuccess(`Collection « ${deleteTarget.name} » supprimée.`);
      setDeleteTarget(null);
    } catch {
      setError("Erreur réseau lors de la suppression.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mv-eyebrow text-brass">Direction éditoriale</p>
          <h2 className="mt-1 font-serif text-[2rem] leading-tight text-obsidian">
            Collections
          </h2>
          <p className="mt-1 font-sans text-[13px] text-taupe">
            Organisez vos capsules saisonnières, téléversez les couvertures et gérez la mise en avant.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={handleRefresh}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Actualiser
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={openCreate}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            Nouvelle collection
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-danger/35 bg-danger-soft px-4 py-3 text-[13px] text-danger"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="border border-success/35 bg-success-soft px-4 py-3 text-[13px] text-success"
        >
          {feedback}
        </div>
      )}

      {collections.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-border bg-ivory px-6 py-16 text-center">
          <Layers className="h-8 w-8 text-taupe-light" aria-hidden="true" />
          <p className="mt-4 font-serif text-xl text-obsidian">
            Aucune collection
          </p>
          <p className="mt-1 max-w-sm font-sans text-[13px] text-taupe">
            Créez votre première collection éditoriale pour regrouper vos silhouettes.
          </p>
          <Button
            variant="primary"
            size="sm"
            className="mt-5"
            onClick={openCreate}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            Créer une collection
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {collections.map((collection) => (
            <article
              key={collection.id}
              className="flex flex-col overflow-hidden border border-border bg-ivory transition-colors hover:border-border-strong"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-studio">
                {collection.heroImageUrl ? (
                  <img
                    src={collection.heroImageUrl}
                    alt={collection.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-taupe-light">
                    <Layers className="h-8 w-8" aria-hidden="true" />
                  </div>
                )}

                <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                  {collection.isFeatured && (
                    <Badge variant="limited" icon={<Star className="h-3 w-3" />}>
                      En vedette
                    </Badge>
                  )}
                  <Badge
                    variant="status"
                    tone={collection.isActive ? "success" : "neutral"}
                    dot
                  >
                    {collection.isActive ? "Active" : "Masquée"}
                  </Badge>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {collection.season && (
                      <p className="mv-micro text-brass">{collection.season}</p>
                    )}
                    <h3 className="mt-1 truncate font-serif text-[1.45rem] leading-tight text-obsidian">
                      {collection.name}
                    </h3>
                    <p className="mt-0.5 font-mono text-[11px] text-taupe">
                      /{collection.slug} · ordre {collection.sortOrder}
                    </p>
                  </div>
                </div>

                {collection.description && (
                  <p className="mt-3 line-clamp-2 font-sans text-[13px] leading-relaxed text-taupe">
                    {collection.description}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 mt-5">
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openEdit(collection)}
                      leftIcon={<Pencil className="h-3.5 w-3.5" />}
                    >
                      Éditer
                    </Button>
                    <button
                      type="button"
                      disabled={togglingId === collection.id}
                      onClick={() => toggleFeatured(collection)}
                      aria-label={
                        collection.isFeatured
                          ? `Retirer ${collection.name} de la mise en avant`
                          : `Mettre ${collection.name} en avant`
                      }
                      className={cn(
                        "inline-flex h-9 w-9 items-center justify-center border transition-colors",
                        collection.isFeatured
                          ? "border-brass bg-brass-soft text-brass-dark hover:bg-brass/20"
                          : "border-border bg-ivory text-taupe hover:border-border-strong hover:text-obsidian"
                      )}
                    >
                      <Star
                        className={cn(
                          "h-3.5 w-3.5",
                          collection.isFeatured && "fill-current"
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Link
                      href={ROUTES.collectionDetail(collection.slug)}
                      target="_blank"
                      aria-label={`Voir la collection ${collection.name} en boutique`}
                      className="inline-flex h-9 w-9 items-center justify-center border border-border bg-ivory text-taupe transition-colors hover:border-obsidian hover:text-obsidian"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(collection)}
                      aria-label={`Supprimer ${collection.name}`}
                      className="inline-flex h-9 w-9 items-center justify-center border border-border bg-ivory text-taupe transition-colors hover:border-danger hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modale Création / Édition */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        title={editing ? `Modifier « ${editing.name} »` : "Nouvelle collection"}
        description="Définissez l'identité, la couverture et la mise en avant éditoriale."
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              form="mv-collection-form"
              variant="primary"
              size="sm"
              loading={saving}
            >
              {editing ? "Enregistrer" : "Créer la collection"}
            </Button>
          </div>
        }
      >
        <form
          id="mv-collection-form"
          onSubmit={handleSubmit}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Nom de la collection"
              required
              value={form.name}
              onChange={(event) => {
                const value = event.target.value;
                setForm((prev) => ({
                  ...prev,
                  name: value,
                  slug: slugTouched ? prev.slug : slugify(value),
                }));
              }}
              placeholder="Automne-Hiver Architectural"
              error={fieldErrors.name?.[0]}
            />
            <Input
              label="Slug URL"
              value={form.slug}
              onChange={(event) => {
                setSlugTouched(true);
                setForm((prev) => ({ ...prev, slug: slugify(event.target.value) }));
              }}
              placeholder="automne-hiver-architectural"
              error={fieldErrors.slug?.[0]}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Saison"
              value={form.season}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, season: event.target.value }))
              }
              placeholder="Automne — Hiver 2026"
              error={fieldErrors.season?.[0]}
            />
            <Input
              label="Ordre d'affichage"
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, sortOrder: event.target.value }))
              }
              error={fieldErrors.sortOrder?.[0]}
            />
          </div>

          <Textarea
            label="Description éditoriale"
            value={form.description}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, description: event.target.value }))
            }
            rows={3}
            placeholder="Présentation de la palette, des matières et de l'esprit de la capsule..."
            error={fieldErrors.description?.[0]}
          />

          {/* Image de couverture + upload */}
          <div className="space-y-3 border border-border bg-cream/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-obsidian">
                Image de couverture
              </p>
              <label
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-2 border border-obsidian bg-obsidian px-3.5 font-sans text-[10.5px] font-medium uppercase tracking-[0.14em] text-alabaster transition-colors hover:bg-obsidian-soft",
                  uploading && "pointer-events-none opacity-60"
                )}
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {uploading ? "Téléversement..." : "Uploader une image"}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.avif"
                  onChange={handleCoverUpload}
                  className="sr-only"
                  disabled={uploading}
                />
              </label>
            </div>

            <Input
              placeholder="/uploads/... ou https://..."
              value={form.heroImageUrl}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, heroImageUrl: event.target.value }))
              }
              error={fieldErrors.heroImageUrl?.[0]}
            />

            {form.heroImageUrl && (
              <div className="relative aspect-[16/9] w-full overflow-hidden border border-border bg-studio">
                <img
                  src={form.heroImageUrl}
                  alt="Aperçu de la couverture"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
          </div>

          {/* Options */}
          <div className="flex flex-wrap gap-6 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-[13px] text-obsidian">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, isFeatured: event.target.checked }))
                }
                className="h-4 w-4 accent-[#9c7a4c]"
              />
              Mettre en avant sur la boutique
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2.5 text-[13px] text-obsidian">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, isActive: event.target.checked }))
                }
                className="h-4 w-4 accent-[#141311]"
              />
              Collection visible (active)
            </label>
          </div>
        </form>
      </Modal>

      {/* Modale confirmation suppression */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        size="sm"
        title="Supprimer la collection"
        description={
          deleteTarget
            ? `Confirmez-vous la suppression définitive de « ${deleteTarget.name} » ?`
            : undefined
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Annuler
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={confirmDelete}
            >
              Supprimer
            </Button>
          </div>
        }
      >
        <p className="font-sans text-[13.5px] leading-relaxed text-taupe">
          Cette action retire la collection du catalogue. Les produits associés ne seront
          pas supprimés mais ne seront plus rattachés à cette collection.
        </p>
      </Modal>
    </div>
  );
}
