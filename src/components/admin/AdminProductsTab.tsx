"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  Box,
  Check,
  ExternalLink,
  ImagePlus,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import {
  Badge,
  Button,
  Input,
  Modal,
  Select,
  Textarea,
} from "@/components/ui";
import {
  API_ROUTES,
  BADGE_LABELS,
  CURRENCIES,
  FABRIC_LABELS,
  FIT_LABELS,
  ROUTES,
  SILHOUETTE_LABELS,
  STANDARD_SIZES,
} from "@/lib/constants";
import { cn, formatPrice, slugify } from "@/lib/utils";
import type {
  ApiResponse,
  Category,
  Collection,
  CurrencyCode,
  FabricType,
  GarmentFit,
  GarmentSilhouette,
  Product,
  ProductBadge,
  ProductColor,
  ProductSize,
} from "@/types";

export interface AdminProductsTabProps {
  products: Product[];
  categories: Category[];
  collections: Collection[];
  defaultCurrency: CurrencyCode;
  onProductsChange: (products: Product[]) => void;
}

type ModalSection = "general" | "craft" | "variants" | "media";

interface ImageDraft {
  id: string;
  url: string;
  alt: string;
  colorId?: string;
  isPrimary: boolean;
  sortOrder: number;
}

interface Model3DDraft {
  id?: string;
  glbUrl: string;
  format: "glb" | "gltf";
  isProceduralDemo: boolean;
  label: string;
  fabricType: FabricType;
  defaultColorHex: string;
  scale: string;
  yOffset: string;
}

interface VariantDraft {
  id?: string;
  sku: string;
  colorId: string;
  sizeId: string;
  price: number;
  stock: number;
  isAvailable: boolean;
}

interface ProductFormState {
  name: string;
  slug: string;
  sku: string;
  shortDescription: string;
  description: string;
  price: string;
  compareAtPrice: string;
  currency: CurrencyCode;
  categoryId: string;
  collectionIds: string[];
  fabricType: FabricType;
  silhouette: GarmentSilhouette;
  fit: GarmentFit;
  composition: string;
  careText: string;
  origin: string;
  badge: ProductBadge | "";
  isFeatured: boolean;
  isNew: boolean;
  isActive: boolean;
  colors: ProductColor[];
  sizes: ProductSize[];
  variants: VariantDraft[];
  images: ImageDraft[];
  model3d: Model3DDraft | null;
}

interface UploadPayloadData {
  url: string;
  path: string;
  bucket: string;
  sizeBytes: number;
  mimeType: string;
  kind: "image" | "model3d";
}

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeHex(raw: string): string {
  const cleaned = raw.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(cleaned) ? cleaned.toUpperCase() : "#141311";
}

function syncVariants(
  baseSku: string,
  basePrice: number,
  colors: ProductColor[],
  sizes: ProductSize[],
  existing: VariantDraft[]
): VariantDraft[] {
  const existingMap = new Map<string, VariantDraft>();
  for (const variant of existing) {
    existingMap.set(`${variant.colorId}__${variant.sizeId}`, variant);
  }

  const cleanSku = (baseSku.trim() || "MV").toUpperCase();
  const next: VariantDraft[] = [];

  for (const color of colors) {
    for (const size of sizes) {
      const key = `${color.id}__${size.id}`;
      const match = existingMap.get(key);
      if (match) {
        next.push(match);
      } else {
        const colorCode = slugify(color.name).slice(0, 3).toUpperCase() || "CLR";
        next.push({
          sku: `${cleanSku}-${colorCode}-${size.code.toUpperCase()}`,
          colorId: color.id,
          sizeId: size.id,
          price: basePrice,
          stock: 5,
          isAvailable: true,
        });
      }
    }
  }

  return next;
}

function createEmptyForm(
  categories: Category[],
  defaultCurrency: CurrencyCode
): ProductFormState {
  const firstCategory = categories[0]?.id ?? "cat-manteaux";
  const initialColor: ProductColor = {
    id: "col-obsidienne",
    name: "Obsidienne",
    slug: "obsidienne",
    hex: "#141311",
    isDefault: true,
  };
  const initialSizes: ProductSize[] = STANDARD_SIZES.slice(1, 4).map((s) => ({
    ...s,
  }));

  return {
    name: "",
    slug: "",
    sku: "MV-",
    shortDescription: "",
    description: "",
    price: "280",
    compareAtPrice: "",
    currency: defaultCurrency,
    categoryId: firstCategory,
    collectionIds: [],
    fabricType: "wool",
    silhouette: "coat",
    fit: "tailored",
    composition: "",
    careText: "Nettoyage à sec recommandé",
    origin: "Atelier Paris",
    badge: "nouveau",
    isFeatured: false,
    isNew: true,
    isActive: true,
    colors: [initialColor],
    sizes: initialSizes,
    variants: syncVariants("MV", 280, [initialColor], initialSizes, []),
    images: [],
    model3d: null,
  };
}

function productToForm(product: Product): ProductFormState {
  const colors = product.colors.length
    ? product.colors.map((c) => ({ ...c }))
    : [
        {
          id: "col-obsidienne",
          name: "Obsidienne",
          slug: "obsidienne",
          hex: "#141311",
          isDefault: true,
        },
      ];
  const sizes = product.sizes.length
    ? product.sizes.map((s) => ({ ...s }))
    : STANDARD_SIZES.slice(1, 4).map((s) => ({ ...s }));

  const variants: VariantDraft[] = product.variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    colorId: v.colorId,
    sizeId: v.sizeId,
    price: v.price,
    stock: v.stock,
    isAvailable: v.isAvailable,
  }));

  return {
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    shortDescription: product.shortDescription,
    description: product.description,
    price: String(product.price),
    compareAtPrice:
      product.compareAtPrice !== undefined ? String(product.compareAtPrice) : "",
    currency: product.currency,
    categoryId: product.categoryId,
    collectionIds: [...product.collectionIds],
    fabricType: product.fabricType,
    silhouette: product.silhouette,
    fit: product.fit,
    composition: product.composition,
    careText: product.careInstructions.join("\n"),
    origin: product.origin,
    badge: product.badge ?? "",
    isFeatured: product.isFeatured,
    isNew: product.isNew,
    isActive: product.isActive,
    colors,
    sizes,
    variants: syncVariants(product.sku, product.price, colors, sizes, variants),
    images: product.images.map((img, idx) => ({
      id: img.id,
      url: img.url,
      alt: img.alt,
      colorId: img.colorId,
      isPrimary: img.isPrimary,
      sortOrder: img.sortOrder ?? idx,
    })),
    model3d: product.model3d
      ? {
          id: product.model3d.id,
          glbUrl: product.model3d.glbUrl,
          format: product.model3d.format,
          isProceduralDemo: product.model3d.isProceduralDemo,
          label: product.model3d.label,
          fabricType: product.model3d.fabricType,
          defaultColorHex: product.model3d.defaultColorHex,
          scale: product.model3d.scale !== undefined ? String(product.model3d.scale) : "",
          yOffset:
            product.model3d.yOffset !== undefined ? String(product.model3d.yOffset) : "",
        }
      : null,
  };
}

export function AdminProductsTab({
  products,
  categories,
  collections,
  defaultCurrency,
  onProductsChange,
}: AdminProductsTabProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [refreshing, setRefreshing] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalSection, setModalSection] = useState<ModalSection>("general");
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(() =>
    createEmptyForm(categories, defaultCurrency)
  );
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingModel, setUploadingModel] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#6B655D");
  const [bulkStock, setBulkStock] = useState("5");

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((product) => {
      if (categoryFilter !== "all" && product.categoryId !== categoryFilter) {
        return false;
      }
      if (statusFilter === "active" && !product.isActive) return false;
      if (statusFilter === "inactive" && product.isActive) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        FABRIC_LABELS[product.fabricType].toLowerCase().includes(q) ||
        SILHOUETTE_LABELS[product.silhouette].toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, statusFilter]);

  function showSuccess(message: string) {
    setFeedback(message);
    window.setTimeout(() => setFeedback((prev) => (prev === message ? null : prev)), 3200);
  }

  function openCreate() {
    setEditing(null);
    setForm(createEmptyForm(categories, defaultCurrency));
    setSlugTouched(false);
    setModalSection("general");
    setError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setForm(productToForm(product));
    setSlugTouched(true);
    setModalSection("general");
    setError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setError(null);
    try {
      const response = await fetch(
        `${API_ROUTES.products}?includeInactive=true&pageSize=48`,
        { cache: "no-store" }
      );
      const payload = (await response.json()) as ApiResponse<Product[]>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Impossible de rafraîchir le catalogue."
        );
        return;
      }
      onProductsChange(payload.data);
    } catch {
      setError("Erreur réseau lors du rafraîchissement des produits.");
    } finally {
      setRefreshing(false);
    }
  }

  async function toggleActive(product: Product) {
    setTogglingId(product.id);
    setError(null);
    try {
      const response = await fetch(API_ROUTES.productById(product.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !product.isActive }),
      });
      const payload = (await response.json()) as ApiResponse<Product>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Impossible de modifier la visibilité."
        );
        return;
      }
      onProductsChange(
        products.map((p) => (p.id === product.id ? payload.data : p))
      );
      showSuccess(
        `« ${payload.data.name} » est désormais ${payload.data.isActive ? "actif" : "désactivé"}.`
      );
    } catch {
      setError("Erreur réseau lors de la mise à jour du statut.");
    } finally {
      setTogglingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(API_ROUTES.productById(deleteTarget.id), {
        method: "DELETE",
      });
      const payload = (await response.json()) as ApiResponse<{ id: string; deleted: boolean }>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Impossible de supprimer ce produit."
        );
        return;
      }
      onProductsChange(products.filter((p) => p.id !== deleteTarget.id));
      showSuccess(`Produit « ${deleteTarget.name} » supprimé.`);
      setDeleteTarget(null);
    } catch {
      setError("Erreur réseau lors de la suppression du produit.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleImageFilesUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    setUploadingImages(true);
    setError(null);
    const uploaded: ImageDraft[] = [];

    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("bucket", "product-images");
        formData.append("folder", slugify(form.sku || form.name) || "catalog");

        const response = await fetch(API_ROUTES.upload, {
          method: "POST",
          body: formData,
        });
        const payload = (await response.json()) as ApiResponse<UploadPayloadData>;
        if (!response.ok || !payload.ok) {
          setError(
            !payload.ok
              ? payload.error.message
              : `Échec du téléversement pour ${file.name}.`
          );
          continue;
        }
        uploaded.push({
          id: makeLocalId("img"),
          url: payload.data.url,
          alt: form.name.trim() || file.name,
          isPrimary: form.images.length === 0 && uploaded.length === 0,
          sortOrder: form.images.length + uploaded.length,
        });
      }

      if (uploaded.length > 0) {
        setForm((prev) => ({ ...prev, images: [...prev.images, ...uploaded] }));
        showSuccess(`${uploaded.length} image(s) téléversée(s).`);
      }
    } catch {
      setError("Erreur réseau lors du téléversement d'images.");
    } finally {
      setUploadingImages(false);
    }
  }

  function addManualImageUrl() {
    const trimmed = newImageUrl.trim();
    if (!trimmed) return;
    if (
      !trimmed.startsWith("/") &&
      !trimmed.startsWith("https://") &&
      !trimmed.startsWith("http://")
    ) {
      setError("L'URL d'image doit commencer par /, https:// ou http://.");
      return;
    }
    setForm((prev) => ({
      ...prev,
      images: [
        ...prev.images,
        {
          id: makeLocalId("img"),
          url: trimmed,
          alt: prev.name.trim() || "Visuel produit",
          isPrimary: prev.images.length === 0,
          sortOrder: prev.images.length,
        },
      ],
    }));
    setNewImageUrl("");
  }

  function setPrimaryImage(id: string) {
    setForm((prev) => ({
      ...prev,
      images: prev.images.map((img) => ({
        ...img,
        isPrimary: img.id === id,
      })),
    }));
  }

  function removeImage(id: string) {
    setForm((prev) => {
      const remaining = prev.images.filter((img) => img.id !== id);
      if (remaining.length > 0 && !remaining.some((img) => img.isPrimary)) {
        remaining[0] = { ...remaining[0], isPrimary: true };
      }
      return { ...prev, images: remaining };
    });
  }

  async function handleModel3DUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const ext = file.name.toLowerCase().endsWith(".gltf") ? "gltf" : "glb";
    setUploadingModel(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bucket", "product-models-3d");
      formData.append("folder", slugify(form.sku || form.name) || "models");

      const response = await fetch(API_ROUTES.upload, {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as ApiResponse<UploadPayloadData>;
      if (!response.ok || !payload.ok) {
        setError(
          !payload.ok
            ? payload.error.message
            : "Échec du téléversement du modèle 3D."
        );
        return;
      }

      setForm((prev) => ({
        ...prev,
        model3d: {
          id: prev.model3d?.id,
          glbUrl: payload.data.url,
          format: ext,
          isProceduralDemo: false,
          label: prev.model3d?.label || `Modèle 3D ${prev.name.trim() || ""}`.trim(),
          fabricType: prev.fabricType,
          defaultColorHex: prev.colors[0]?.hex ?? "#141311",
          scale: prev.model3d?.scale ?? "",
          yOffset: prev.model3d?.yOffset ?? "",
        },
      }));
      showSuccess(`Modèle 3D (.${ext}) téléversé avec succès.`);
    } catch {
      setError("Erreur réseau lors du téléversement du modèle 3D.");
    } finally {
      setUploadingModel(false);
    }
  }

  function toggleStandardSize(size: ProductSize) {
    setForm((prev) => {
      const exists = prev.sizes.some((s) => s.id === size.id);
      if (exists && prev.sizes.length === 1) {
        return prev; // Garder au moins une taille
      }
      const nextSizes = exists
        ? prev.sizes.filter((s) => s.id !== size.id)
        : [...prev.sizes, { ...size }].sort((a, b) => a.sortOrder - b.sortOrder);
      const parsedPrice = Number.parseFloat(prev.price) || 0;
      return {
        ...prev,
        sizes: nextSizes,
        variants: syncVariants(prev.sku, parsedPrice, prev.colors, nextSizes, prev.variants),
      };
    });
  }

  function addColor() {
    const trimmedName = newColorName.trim();
    if (!trimmedName) return;
    const slug = slugify(trimmedName) || makeLocalId("c");
    const hex = normalizeHex(newColorHex);
    const id = `col-${slug}-${Math.random().toString(36).slice(2, 5)}`;

    setForm((prev) => {
      const nextColors: ProductColor[] = [
        ...prev.colors,
        {
          id,
          name: trimmedName,
          slug,
          hex,
          isDefault: prev.colors.length === 0,
        },
      ];
      const parsedPrice = Number.parseFloat(prev.price) || 0;
      return {
        ...prev,
        colors: nextColors,
        variants: syncVariants(prev.sku, parsedPrice, nextColors, prev.sizes, prev.variants),
      };
    });
    setNewColorName("");
  }

  function removeColor(id: string) {
    setForm((prev) => {
      if (prev.colors.length <= 1) return prev;
      const nextColors = prev.colors.filter((c) => c.id !== id);
      if (!nextColors.some((c) => c.isDefault)) {
        nextColors[0] = { ...nextColors[0], isDefault: true };
      }
      const parsedPrice = Number.parseFloat(prev.price) || 0;
      return {
        ...prev,
        colors: nextColors,
        variants: syncVariants(prev.sku, parsedPrice, nextColors, prev.sizes, prev.variants),
      };
    });
  }

  function updateColor(id: string, patch: Partial<ProductColor>) {
    setForm((prev) => ({
      ...prev,
      colors: prev.colors.map((c) => {
        if (patch.isDefault) {
          return c.id === id ? { ...c, ...patch, isDefault: true } : { ...c, isDefault: false };
        }
        return c.id === id ? { ...c, ...patch } : c;
      }),
    }));
  }

  function applyBulkStock() {
    const stockNum = Math.max(0, Number.parseInt(bulkStock, 10) || 0);
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v) => ({
        ...v,
        stock: stockNum,
        isAvailable: stockNum > 0,
      })),
    }));
    showSuccess(`Stock de ${stockNum} appliqué à toutes les variantes.`);
  }

  function toggleCollection(id: string) {
    setForm((prev) => {
      const exists = prev.collectionIds.includes(id);
      return {
        ...prev,
        collectionIds: exists
          ? prev.collectionIds.filter((cid) => cid !== id)
          : [...prev.collectionIds, id],
      };
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});

    const parsedPrice = Number.parseFloat(form.price);
    const parsedCompareAt = form.compareAtPrice.trim()
      ? Number.parseFloat(form.compareAtPrice)
      : null;

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError("Veuillez saisir un prix valide.");
      setModalSection("general");
      setSaving(false);
      return;
    }

    const selectedCategory = categoryMap.get(form.categoryId);
    const careInstructions = form.careText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const modelPayload =
      form.model3d && (form.model3d.glbUrl.trim() || form.model3d.isProceduralDemo)
        ? {
            id: form.model3d.id,
            glbUrl: form.model3d.glbUrl.trim(),
            format: form.model3d.format,
            isProceduralDemo: form.model3d.isProceduralDemo,
            label: form.model3d.label.trim() || "Modèle 3D",
            fabricType: form.model3d.fabricType,
            defaultColorHex: normalizeHex(form.model3d.defaultColorHex),
            scale:
              form.model3d.scale.trim() && Number(form.model3d.scale) > 0
                ? Number(form.model3d.scale)
                : undefined,
            yOffset:
              form.model3d.yOffset.trim() && Number.isFinite(Number(form.model3d.yOffset))
                ? Number(form.model3d.yOffset)
                : undefined,
          }
        : null;

    const payloadBody = {
      name: form.name.trim(),
      slug: (form.slug.trim() || slugify(form.name)) || undefined,
      sku: form.sku.trim(),
      shortDescription: form.shortDescription.trim(),
      description: form.description.trim(),
      price: parsedPrice,
      compareAtPrice:
        parsedCompareAt !== null && Number.isFinite(parsedCompareAt)
          ? parsedCompareAt
          : null,
      currency: form.currency,
      categoryId: form.categoryId,
      categorySlug: selectedCategory?.slug,
      collectionIds: form.collectionIds,
      fabricType: form.fabricType,
      silhouette: form.silhouette,
      fit: form.fit,
      composition: form.composition.trim(),
      careInstructions,
      origin: form.origin.trim() || "Atelier Paris",
      badge: form.badge === "" ? null : form.badge,
      isFeatured: form.isFeatured,
      isNew: form.isNew,
      isActive: form.isActive,
      images: form.images.map((img, idx) => ({
        id: img.id.startsWith("img-") ? undefined : img.id,
        url: img.url,
        alt: img.alt.trim() || form.name.trim(),
        colorId: img.colorId || undefined,
        isPrimary: img.isPrimary,
        sortOrder: idx,
      })),
      model3d: modelPayload,
      colors: form.colors.map((c) => ({
        ...c,
        name: c.name.trim() || "Couleur",
        slug: slugify(c.slug || c.name) || "couleur",
        hex: normalizeHex(c.hex),
      })),
      sizes: form.sizes,
      variants: form.variants.map((v) => ({
        id: v.id,
        sku: v.sku.trim() || `${form.sku.trim()}-VAR`,
        colorId: v.colorId,
        sizeId: v.sizeId,
        price: Number.isFinite(v.price) ? Math.max(0, v.price) : parsedPrice,
        stock: Number.isFinite(v.stock) ? Math.max(0, Math.round(v.stock)) : 0,
        isAvailable: v.isAvailable,
      })),
    };

    try {
      const endpoint = editing
        ? API_ROUTES.productById(editing.id)
        : API_ROUTES.products;
      const method = editing ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadBody),
      });
      const payload = (await response.json()) as ApiResponse<Product>;

      if (!response.ok || !payload.ok) {
        if (!payload.ok) {
          setError(payload.error.message);
          if (payload.error.details) {
            setFieldErrors(payload.error.details);
          }
        } else {
          setError("Enregistrement du produit impossible.");
        }
        return;
      }

      if (editing) {
        onProductsChange(
          products.map((p) => (p.id === editing.id ? payload.data : p))
        );
        showSuccess(`Produit « ${payload.data.name} » mis à jour.`);
      } else {
        onProductsChange([payload.data, ...products]);
        showSuccess(`Produit « ${payload.data.name} » créé.`);
      }
      setModalOpen(false);
    } catch {
      setError("Erreur réseau lors de l'enregistrement du produit.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mv-eyebrow text-brass">Catalogue &amp; Studio 3D</p>
          <h2 className="mt-1 font-serif text-[2rem] leading-tight text-obsidian">
            Produits
          </h2>
          <p className="mt-1 font-sans text-[13px] text-taupe">
            Gérez vos pièces, variantes, stocks, visuels HD et modèles 3D (.glb / .gltf).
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
            Nouveau produit
          </Button>
        </div>
      </div>

      {error && !modalOpen && (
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

      {/* Barre de recherche et filtres */}
      <div className="grid grid-cols-1 gap-3 border border-border bg-ivory p-4 md:grid-cols-12">
        <div className="md:col-span-5">
          <Input
            placeholder="Rechercher par nom, SKU, tissu..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
            aria-label="Rechercher un produit"
          />
        </div>
        <div className="md:col-span-4">
          <Select
            aria-label="Filtrer par catégorie"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            options={[
              { value: "all", label: "Toutes les catégories" },
              ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
            ]}
          />
        </div>
        <div className="md:col-span-3">
          <Select
            aria-label="Filtrer par statut"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as "all" | "active" | "inactive")
            }
            options={[
              { value: "all", label: `Tous (${products.length})` },
              {
                value: "active",
                label: `Actifs (${products.filter((p) => p.isActive).length})`,
              },
              {
                value: "inactive",
                label: `Inactifs (${products.filter((p) => !p.isActive).length})`,
              },
            ]}
          />
        </div>
      </div>

      {/* Tableau desktop / Cartes mobile */}
      {filteredProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-border bg-ivory px-6 py-16 text-center">
          <Package className="h-8 w-8 text-taupe-light" aria-hidden="true" />
          <p className="mt-4 font-serif text-xl text-obsidian">
            Aucun produit trouvé
          </p>
          <p className="mt-1 max-w-sm font-sans text-[13px] text-taupe">
            Ajustez vos filtres ou ajoutez une nouvelle pièce au catalogue.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto border border-border bg-ivory lg:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-cream/60">
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Pièce
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Catégorie / Tissu
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Prix
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Stock
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    3D
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Statut
                  </th>
                  <th className="px-4 py-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.16em] text-taupe">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredProducts.map((product) => {
                  const thumb =
                    product.images.find((i) => i.isPrimary)?.url ??
                    product.images[0]?.url;
                  const catName =
                    categoryMap.get(product.categoryId)?.name ??
                    product.categorySlug;

                  return (
                    <tr
                      key={product.id}
                      className="transition-colors hover:bg-cream/35"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={product.name}
                              className="h-14 w-11 shrink-0 border border-border object-cover"
                            />
                          ) : (
                            <div className="flex h-14 w-11 shrink-0 items-center justify-center border border-border bg-studio text-[10px] text-taupe">
                              MV
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-serif text-[1.12rem] text-obsidian">
                              {product.name}
                            </p>
                            <p className="font-mono text-[11px] text-taupe">
                              {product.sku}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-sans text-[13px] text-obsidian">
                          {catName}
                        </p>
                        <p className="font-sans text-[11.5px] text-taupe">
                          {FABRIC_LABELS[product.fabricType]} ·{" "}
                          {SILHOUETTE_LABELS[product.silhouette]}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-sans text-[13.5px] font-medium text-obsidian">
                          {formatPrice(product.price, product.currency)}
                        </p>
                        {product.compareAtPrice && (
                          <p className="font-sans text-[11px] text-taupe line-through">
                            {formatPrice(product.compareAtPrice, product.currency)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="stock"
                          tone={
                            product.totalStock === 0
                              ? "danger"
                              : product.totalStock <= 5
                                ? "warning"
                                : "success"
                          }
                          dot
                        >
                          {product.totalStock} unité(s)
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        {product.model3d ? (
                          <Badge
                            variant={product.model3d.isProceduralDemo ? "limited" : "demo3d"}
                            icon={<Box className="h-3 w-3" />}
                          >
                            {product.model3d.isProceduralDemo
                              ? "Démo 3D"
                              : product.model3d.format.toUpperCase()}
                          </Badge>
                        ) : (
                          <span className="font-sans text-[11.5px] text-taupe-light">
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          disabled={togglingId === product.id}
                          onClick={() => toggleActive(product)}
                          className="focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass"
                          title="Cliquer pour activer ou désactiver"
                        >
                          <Badge
                            variant="status"
                            tone={product.isActive ? "success" : "neutral"}
                            dot
                          >
                            {product.isActive ? "Actif" : "Inactif"}
                          </Badge>
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openEdit(product)}
                            leftIcon={<Pencil className="h-3.5 w-3.5" />}
                          >
                            Éditer
                          </Button>
                          <Link
                            href={ROUTES.productDetail(product.slug)}
                            target="_blank"
                            aria-label={`Voir ${product.name} sur la boutique`}
                            className="inline-flex h-9 w-9 items-center justify-center border border-border bg-ivory text-taupe transition-colors hover:border-obsidian hover:text-obsidian"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            aria-label={`Supprimer ${product.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center border border-border bg-ivory text-taupe transition-colors hover:border-danger hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cartes mobile */}
          <div className="grid grid-cols-1 gap-4 lg:hidden">
            {filteredProducts.map((product) => {
              const thumb =
                product.images.find((i) => i.isPrimary)?.url ??
                product.images[0]?.url;
              return (
                <article
                  key={product.id}
                  className="space-y-3 border border-border bg-ivory p-4"
                >
                  <div className="flex gap-3.5">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={product.name}
                        className="h-20 w-16 shrink-0 border border-border object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-16 shrink-0 items-center justify-center border border-border bg-studio text-[10px] text-taupe">
                        MV
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate font-serif text-[1.2rem] text-obsidian">
                          {product.name}
                        </h3>
                        <button
                          type="button"
                          disabled={togglingId === product.id}
                          onClick={() => toggleActive(product)}
                        >
                          <Badge
                            variant="status"
                            tone={product.isActive ? "success" : "neutral"}
                            dot
                          >
                            {product.isActive ? "Actif" : "Inactif"}
                          </Badge>
                        </button>
                      </div>
                      <p className="font-mono text-[11px] text-taupe">
                        {product.sku}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="font-sans text-[13.5px] font-medium text-obsidian">
                          {formatPrice(product.price, product.currency)}
                        </span>
                        <Badge
                          variant="stock"
                          tone={
                            product.totalStock === 0
                              ? "danger"
                              : product.totalStock <= 5
                                ? "warning"
                                : "success"
                          }
                        >
                          Stock {product.totalStock}
                        </Badge>
                        {product.model3d && (
                          <Badge variant="demo3d">3D</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-t border-border pt-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth
                      onClick={() => openEdit(product)}
                      leftIcon={<Pencil className="h-3.5 w-3.5" />}
                    >
                      Éditer
                    </Button>
                    <Link
                      href={ROUTES.productDetail(product.slug)}
                      target="_blank"
                      aria-label={`Voir ${product.name}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-border bg-ivory text-taupe hover:border-obsidian hover:text-obsidian"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(product)}
                      aria-label={`Supprimer ${product.name}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-border bg-ivory text-taupe hover:border-danger hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Modale Création / Édition */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="xl"
        title={editing ? `Modifier « ${editing.name} »` : "Nouveau produit"}
        description="Renseignez la fiche produit, les variantes de stock, les photos et le modèle 3D."
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-sans text-[12px] text-taupe">
              {form.variants.length} variante(s) · Stock total :{" "}
              <strong className="text-obsidian">
                {form.variants.reduce((acc, v) => acc + (v.stock || 0), 0)}
              </strong>
            </span>
            <div className="flex gap-2">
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
                form="mv-product-form"
                variant="primary"
                size="sm"
                loading={saving}
              >
                {editing ? "Enregistrer" : "Créer le produit"}
              </Button>
            </div>
          </div>
        }
      >
        {/* Sous-onglets du formulaire */}
        <div className="mb-6 flex flex-wrap gap-1.5 border-b border-border pb-3">
          {(
            [
              { id: "general", label: "Général" },
              { id: "craft", label: "Matière & Collections" },
              { id: "variants", label: `Tailles, Couleurs & Stocks (${form.variants.length})` },
              { id: "media", label: `Images (${form.images.length}) & 3D` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModalSection(tab.id)}
              className={cn(
                "border px-3 py-1.5 font-sans text-[11px] uppercase tracking-[0.14em] transition-colors",
                modalSection === tab.id
                  ? "border-obsidian bg-obsidian text-alabaster"
                  : "border-border bg-cream/60 text-taupe hover:border-border-strong hover:text-obsidian"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && modalOpen && (
          <div
            role="alert"
            className="mb-5 border border-danger/35 bg-danger-soft px-4 py-3 text-[13px] text-danger"
          >
            {error}
          </div>
        )}

        <form id="mv-product-form" onSubmit={handleSubmit} className="space-y-5">
          {/* SECTION : GÉNÉRAL */}
          {modalSection === "general" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Nom du produit"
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
                  placeholder="Manteau Solenne Double-Face"
                  error={fieldErrors.name?.[0]}
                />
                <Input
                  label="Référence SKU"
                  required
                  value={form.sku}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, sku: event.target.value }))
                  }
                  placeholder="W229-TSH-001"
                  error={fieldErrors.sku?.[0]}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  label="Slug URL"
                  value={form.slug}
                  onChange={(event) => {
                    setSlugTouched(true);
                    setForm((prev) => ({ ...prev, slug: slugify(event.target.value) }));
                  }}
                  placeholder="manteau-solenne"
                  error={fieldErrors.slug?.[0]}
                />
                <Input
                  label="Prix"
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={form.price}
                  onChange={(event) => {
                    const raw = event.target.value;
                    setForm((prev) => ({ ...prev, price: raw }));
                  }}
                  error={fieldErrors.price?.[0]}
                />
                <Input
                  label="Prix barré (optionnel)"
                  type="number"
                  step="0.01"
                  min={0}
                  value={form.compareAtPrice}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, compareAtPrice: event.target.value }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Select
                  label="Catégorie"
                  required
                  value={form.categoryId}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, categoryId: event.target.value }))
                  }
                  options={categories.map((cat) => ({
                    value: cat.id,
                    label: cat.name,
                  }))}
                  error={fieldErrors.categoryId?.[0]}
                />
                <Select
                  label="Devise"
                  value={form.currency}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      currency: event.target.value as CurrencyCode,
                    }))
                  }
                  options={[
                    { value: "EUR", label: CURRENCIES.EUR.label },
                    { value: "XOF", label: CURRENCIES.XOF.label },
                  ]}
                />
                <Select
                  label="Badge"
                  value={form.badge}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      badge: event.target.value as ProductBadge | "",
                    }))
                  }
                  options={[
                    { value: "", label: "Aucun badge" },
                    ...(Object.entries(BADGE_LABELS) as Array<[ProductBadge, string]>).map(
                      ([value, label]) => ({ value, label })
                    ),
                  ]}
                />
              </div>

              <Input
                label="Description courte"
                value={form.shortDescription}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, shortDescription: event.target.value }))
                }
                placeholder="Résumé concis affiché sur les cartes et aperçus."
              />

              <Textarea
                label="Description détaillée"
                rows={4}
                value={form.description}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, description: event.target.value }))
                }
                placeholder="Histoire de la coupe, tombé de la matière, détails de confection..."
              />

              <Input
                label="Origine / Atelier"
                value={form.origin}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, origin: event.target.value }))
                }
                placeholder="Atelier Paris"
              />

              <div className="flex flex-wrap gap-6 pt-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-obsidian">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, isActive: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[#141311]"
                  />
                  Produit actif (visible)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-obsidian">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, isFeatured: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[#9c7a4c]"
                  />
                  Pièce en vedette
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-obsidian">
                  <input
                    type="checkbox"
                    checked={form.isNew}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, isNew: event.target.checked }))
                    }
                    className="h-4 w-4 accent-[#9c7a4c]"
                  />
                  Nouveauté
                </label>
              </div>
            </div>
          )}

          {/* SECTION : MATIÈRE & COLLECTIONS */}
          {modalSection === "craft" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Select
                  label="Tissu principal"
                  value={form.fabricType}
                  onChange={(event) => {
                    const fabric = event.target.value as FabricType;
                    setForm((prev) => ({
                      ...prev,
                      fabricType: fabric,
                      model3d: prev.model3d
                        ? { ...prev.model3d, fabricType: fabric }
                        : null,
                    }));
                  }}
                  options={(Object.entries(FABRIC_LABELS) as Array<[FabricType, string]>).map(
                    ([value, label]) => ({ value, label })
                  )}
                />
                <Select
                  label="Silhouette 3D"
                  value={form.silhouette}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      silhouette: event.target.value as GarmentSilhouette,
                    }))
                  }
                  options={(
                    Object.entries(SILHOUETTE_LABELS) as Array<[GarmentSilhouette, string]>
                  ).map(([value, label]) => ({ value, label }))}
                />
                <Select
                  label="Coupe"
                  value={form.fit}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      fit: event.target.value as GarmentFit,
                    }))
                  }
                  options={(Object.entries(FIT_LABELS) as Array<[GarmentFit, string]>).map(
                    ([value, label]) => ({ value, label })
                  )}
                />
              </div>

              <Input
                label="Composition"
                value={form.composition}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, composition: event.target.value }))
                }
                placeholder="90% Laine vierge, 10% Cachemire"
              />

              <Textarea
                label="Conseils d'entretien (une ligne par consigne)"
                rows={4}
                value={form.careText}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, careText: event.target.value }))
                }
                placeholder={"Nettoyage à sec recommandé\nRepassage doux sur l'envers"}
              />

              <div className="space-y-3 border border-border bg-cream/40 p-4">
                <p className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-obsidian">
                  Collections associées
                </p>
                {collections.length === 0 ? (
                  <p className="text-[13px] text-taupe">
                    Aucune collection créée pour le moment.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {collections.map((col) => {
                      const checked = form.collectionIds.includes(col.id);
                      return (
                        <label
                          key={col.id}
                          className={cn(
                            "flex cursor-pointer items-center gap-2.5 border px-3 py-2.5 text-[13px] transition-colors",
                            checked
                              ? "border-obsidian bg-ivory text-obsidian"
                              : "border-border bg-ivory/60 text-taupe hover:border-border-strong"
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCollection(col.id)}
                            className="h-4 w-4 accent-[#141311]"
                          />
                          <span className="truncate">{col.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION : TAILLES, COULEURS & STOCKS */}
          {modalSection === "variants" && (
            <div className="space-y-6">
              {/* Tailles */}
              <div className="space-y-2.5">
                <p className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-obsidian">
                  Tailles disponibles
                </p>
                <div className="flex flex-wrap gap-2">
                  {STANDARD_SIZES.map((size) => {
                    const active = form.sizes.some((s) => s.id === size.id);
                    return (
                      <button
                        key={size.id}
                        type="button"
                        onClick={() => toggleStandardSize(size)}
                        className={cn(
                          "inline-flex h-10 min-w-[52px] items-center justify-center gap-1.5 border px-3 font-sans text-[12px] font-medium uppercase tracking-[0.12em] transition-colors",
                          active
                            ? "border-obsidian bg-obsidian text-alabaster"
                            : "border-border bg-ivory text-taupe hover:border-border-strong hover:text-obsidian"
                        )}
                      >
                        {active && <Check className="h-3 w-3" aria-hidden="true" />}
                        {size.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Couleurs */}
              <div className="space-y-3 border border-border bg-cream/40 p-4">
                <p className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-obsidian">
                  Couleurs
                </p>

                <div className="space-y-2">
                  {form.colors.map((color) => (
                    <div
                      key={color.id}
                      className="flex flex-wrap items-center gap-2 border border-border bg-ivory p-2.5"
                    >
                      <input
                        type="color"
                        value={normalizeHex(color.hex)}
                        onChange={(event) =>
                          updateColor(color.id, { hex: event.target.value })
                        }
                        aria-label={`Teinte pour ${color.name}`}
                        className="h-9 w-10 cursor-pointer border border-border bg-transparent p-0.5"
                      />
                      <input
                        type="text"
                        value={color.name}
                        onChange={(event) =>
                          updateColor(color.id, {
                            name: event.target.value,
                            slug: slugify(event.target.value) || color.slug,
                          })
                        }
                        aria-label="Nom de la couleur"
                        className="h-9 min-w-[140px] flex-1 border border-border bg-ivory px-2.5 text-[13px] text-obsidian focus:border-brass focus:outline-none"
                      />
                      <input
                        type="text"
                        value={color.hex}
                        onChange={(event) =>
                          updateColor(color.id, { hex: event.target.value })
                        }
                        aria-label="Code hexadécimal"
                        className="h-9 w-24 border border-border bg-ivory px-2 font-mono text-[12px] text-obsidian focus:border-brass focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => updateColor(color.id, { isDefault: true })}
                        className={cn(
                          "inline-flex h-9 items-center gap-1 border px-2.5 text-[10.5px] uppercase tracking-[0.12em]",
                          color.isDefault
                            ? "border-brass bg-brass-soft text-brass-dark"
                            : "border-border bg-cream/60 text-taupe hover:text-obsidian"
                        )}
                      >
                        <Star className="h-3 w-3" aria-hidden="true" />
                        Défaut
                      </button>
                      <button
                        type="button"
                        disabled={form.colors.length <= 1}
                        onClick={() => removeColor(color.id)}
                        aria-label={`Retirer la couleur ${color.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center border border-border text-taupe hover:border-danger hover:text-danger disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <input
                    type="color"
                    value={normalizeHex(newColorHex)}
                    onChange={(event) => setNewColorHex(event.target.value)}
                    aria-label="Choisir une nouvelle couleur"
                    className="h-10 w-10 cursor-pointer border border-border bg-ivory p-0.5"
                  />
                  <Input
                    placeholder="Nom de la couleur (ex: Écru, Marine)"
                    value={newColorName}
                    onChange={(event) => setNewColorName(event.target.value)}
                    containerClassName="flex-1 min-w-[180px]"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={addColor}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Ajouter
                  </Button>
                </div>
              </div>

              {/* Stocks par variante */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <p className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-obsidian">
                    Matrice de stocks par variante
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={bulkStock}
                      onChange={(event) => setBulkStock(event.target.value)}
                      aria-label="Stock global à appliquer"
                      className="h-9 w-20 border border-border bg-ivory px-2.5 text-[13px] text-obsidian"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={applyBulkStock}
                    >
                      Appliquer à tout
                    </Button>
                  </div>
                </div>

                <div className="max-h-72 overflow-auto border border-border bg-ivory">
                  <table className="w-full border-collapse text-left text-[12.5px]">
                    <thead className="sticky top-0 border-b border-border bg-cream">
                      <tr>
                        <th className="px-3 py-2 font-sans text-[10px] font-medium uppercase tracking-[0.14em] text-taupe">
                          Couleur / Taille
                        </th>
                        <th className="px-3 py-2 font-sans text-[10px] font-medium uppercase tracking-[0.14em] text-taupe">
                          SKU Variante
                        </th>
                        <th className="px-3 py-2 font-sans text-[10px] font-medium uppercase tracking-[0.14em] text-taupe">
                          Prix
                        </th>
                        <th className="px-3 py-2 font-sans text-[10px] font-medium uppercase tracking-[0.14em] text-taupe">
                          Stock
                        </th>
                        <th className="px-3 py-2 font-sans text-[10px] font-medium uppercase tracking-[0.14em] text-taupe">
                          Dispo
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {form.variants.map((variant, idx) => {
                        const color = form.colors.find((c) => c.id === variant.colorId);
                        const size = form.sizes.find((s) => s.id === variant.sizeId);
                        return (
                          <tr key={`${variant.colorId}-${variant.sizeId}`}>
                            <td className="px-3 py-2">
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className="h-3 w-3 rounded-full border border-border-strong"
                                  style={{ backgroundColor: color?.hex ?? "#141311" }}
                                  aria-hidden="true"
                                />
                                <span className="text-obsidian">
                                  {color?.name ?? variant.colorId}
                                </span>
                                <span className="font-mono text-[11px] text-taupe">
                                  {size?.code ?? variant.sizeId}
                                </span>
                              </span>
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={variant.sku}
                                onChange={(event) => {
                                  const nextVal = event.target.value;
                                  setForm((prev) => ({
                                    ...prev,
                                    variants: prev.variants.map((v, i) =>
                                      i === idx ? { ...v, sku: nextVal } : v
                                    ),
                                  }));
                                }}
                                className="h-8 w-full min-w-[120px] border border-border bg-ivory px-2 font-mono text-[11.5px]"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={variant.price}
                                onChange={(event) => {
                                  const val = Number.parseFloat(event.target.value) || 0;
                                  setForm((prev) => ({
                                    ...prev,
                                    variants: prev.variants.map((v, i) =>
                                      i === idx ? { ...v, price: val } : v
                                    ),
                                  }));
                                }}
                                className="h-8 w-24 border border-border bg-ivory px-2 text-[12px]"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                value={variant.stock}
                                onChange={(event) => {
                                  const val = Math.max(
                                    0,
                                    Number.parseInt(event.target.value, 10) || 0
                                  );
                                  setForm((prev) => ({
                                    ...prev,
                                    variants: prev.variants.map((v, i) =>
                                      i === idx ? { ...v, stock: val } : v
                                    ),
                                  }));
                                }}
                                className="h-8 w-20 border border-border bg-ivory px-2 text-[12px]"
                              />
                            </td>
                            <td className="px-3 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={variant.isAvailable}
                                onChange={(event) => {
                                  const checked = event.target.checked;
                                  setForm((prev) => ({
                                    ...prev,
                                    variants: prev.variants.map((v, i) =>
                                      i === idx ? { ...v, isAvailable: checked } : v
                                    ),
                                  }));
                                }}
                                aria-label={`Disponibilité variante ${variant.sku}`}
                                className="h-4 w-4 accent-[#141311]"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION : IMAGES & MODÈLE 3D */}
          {modalSection === "media" && (
            <div className="space-y-6">
              {/* Images */}
              <div className="space-y-4 border border-border bg-cream/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-obsidian">
                      Galerie d&apos;images
                    </p>
                    <p className="text-[12px] text-taupe">
                      JPG, PNG, WebP ou AVIF — 8 Mo max par fichier.
                    </p>
                  </div>
                  <label
                    className={cn(
                      "inline-flex h-9 cursor-pointer items-center gap-2 border border-obsidian bg-obsidian px-3.5 font-sans text-[10.5px] font-medium uppercase tracking-[0.14em] text-alabaster transition-colors hover:bg-obsidian-soft",
                      uploadingImages && "pointer-events-none opacity-60"
                    )}
                  >
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploadingImages ? "Téléversement..." : "Uploader des images"}
                    <input
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.webp,.avif"
                      onChange={handleImageFilesUpload}
                      className="sr-only"
                      disabled={uploadingImages}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Input
                    placeholder="Ou coller une URL (/images/... ou https://...)"
                    value={newImageUrl}
                    onChange={(event) => setNewImageUrl(event.target.value)}
                    containerClassName="flex-1 min-w-[220px]"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={addManualImageUrl}
                  >
                    Ajouter URL
                  </Button>
                </div>

                {form.images.length === 0 ? (
                  <p className="py-4 text-center text-[13px] text-taupe">
                    Aucune image ajoutée.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {form.images.map((img) => (
                      <div
                        key={img.id}
                        className={cn(
                          "space-y-2 border bg-ivory p-2.5",
                          img.isPrimary ? "border-brass" : "border-border"
                        )}
                      >
                        <div className="relative aspect-[3/4] overflow-hidden bg-studio">
                          <img
                            src={img.url}
                            alt={img.alt}
                            className="h-full w-full object-cover"
                          />
                          {img.isPrimary && (
                            <span className="absolute left-2 top-2 bg-obsidian px-2 py-0.5 font-sans text-[9.5px] uppercase tracking-[0.14em] text-alabaster">
                              Principale
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          value={img.alt}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              images: prev.images.map((item) =>
                                item.id === img.id
                                  ? { ...item, alt: event.target.value }
                                  : item
                              ),
                            }))
                          }
                          placeholder="Texte alternatif (alt)"
                          className="h-8 w-full border border-border bg-ivory px-2 text-[12px]"
                        />
                        <div className="flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrimaryImage(img.id)}
                            className={cn(
                              "flex-1 border py-1 font-sans text-[10px] uppercase tracking-[0.12em]",
                              img.isPrimary
                                ? "border-brass bg-brass-soft text-brass-dark"
                                : "border-border text-taupe hover:text-obsidian"
                            )}
                          >
                            {img.isPrimary ? "Principale" : "Définir principale"}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImage(img.id)}
                            aria-label="Supprimer l'image"
                            className="inline-flex h-7 w-7 items-center justify-center border border-border text-taupe hover:border-danger hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Modèle 3D */}
              <div className="space-y-4 border border-border bg-cream/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-obsidian">
                      Modèle 3D interactif (.GLB / .GLTF)
                    </p>
                    <p className="text-[12px] text-taupe">
                      Fichiers .glb ou .gltf — 30 Mo max. Charge directement dans la visionneuse Three.js.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label
                      className={cn(
                        "inline-flex h-9 cursor-pointer items-center gap-2 border border-obsidian bg-obsidian px-3.5 font-sans text-[10.5px] font-medium uppercase tracking-[0.14em] text-alabaster transition-colors hover:bg-obsidian-soft",
                        uploadingModel && "pointer-events-none opacity-60"
                      )}
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      {uploadingModel ? "Téléversement..." : "Uploader .glb / .gltf"}
                      <input
                        type="file"
                        accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                        onChange={handleModel3DUpload}
                        className="sr-only"
                        disabled={uploadingModel}
                      />
                    </label>
                    {form.model3d && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setForm((prev) => ({ ...prev, model3d: null }))}
                      >
                        Retirer
                      </Button>
                    )}
                  </div>
                </div>

                {!form.model3d ? (
                  <div className="flex flex-col items-center justify-center border border-dashed border-border-strong bg-ivory/70 px-4 py-8 text-center">
                    <Box className="h-6 w-6 text-taupe-light" aria-hidden="true" />
                    <p className="mt-2 text-[13px] text-taupe">
                      Aucun modèle 3D rattaché à cette pièce.
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="mt-3"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          model3d: {
                            glbUrl: "",
                            format: "glb",
                            isProceduralDemo: true,
                            label: `Aperçu 3D ${prev.name.trim() || "produit"}`,
                            fabricType: prev.fabricType,
                            defaultColorHex: prev.colors[0]?.hex ?? "#141311",
                            scale: "",
                            yOffset: "",
                          },
                        }))
                      }
                    >
                      Activer un modèle 3D de démonstration
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4 border border-border bg-ivory p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={form.model3d.isProceduralDemo ? "limited" : "demo3d"}
                        icon={<Box className="h-3 w-3" />}
                      >
                        {form.model3d.isProceduralDemo
                          ? "Modèle procédural de démonstration"
                          : `Fichier ${form.model3d.format.toUpperCase()} personnalisé`}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Input
                        label="URL du modèle (.glb / .gltf)"
                        placeholder="/models/... ou /uploads/..."
                        value={form.model3d.glbUrl}
                        onChange={(event) => {
                          const url = event.target.value;
                          const format = url.toLowerCase().endsWith(".gltf")
                            ? "gltf"
                            : "glb";
                          setForm((prev) =>
                            prev.model3d
                              ? { ...prev, model3d: { ...prev.model3d, glbUrl: url, format } }
                              : prev
                          );
                        }}
                      />
                      <Input
                        label="Libellé du modèle"
                        value={form.model3d.label}
                        onChange={(event) =>
                          setForm((prev) =>
                            prev.model3d
                              ? {
                                  ...prev,
                                  model3d: { ...prev.model3d, label: event.target.value },
                                }
                              : prev
                          )
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <Input
                        label="Couleur par défaut (#HEX)"
                        value={form.model3d.defaultColorHex}
                        onChange={(event) =>
                          setForm((prev) =>
                            prev.model3d
                              ? {
                                  ...prev,
                                  model3d: {
                                    ...prev.model3d,
                                    defaultColorHex: event.target.value,
                                  },
                                }
                              : prev
                          )
                        }
                      />
                      <Input
                        label="Échelle (optionnel)"
                        type="number"
                        step="0.05"
                        min={0.05}
                        placeholder="1.0"
                        value={form.model3d.scale}
                        onChange={(event) =>
                          setForm((prev) =>
                            prev.model3d
                              ? {
                                  ...prev,
                                  model3d: { ...prev.model3d, scale: event.target.value },
                                }
                              : prev
                          )
                        }
                      />
                      <Input
                        label="Décalage Y (optionnel)"
                        type="number"
                        step="0.05"
                        placeholder="0"
                        value={form.model3d.yOffset}
                        onChange={(event) =>
                          setForm((prev) =>
                            prev.model3d
                              ? {
                                  ...prev,
                                  model3d: { ...prev.model3d, yOffset: event.target.value },
                                }
                              : prev
                          )
                        }
                      />
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-obsidian">
                      <input
                        type="checkbox"
                        checked={form.model3d.isProceduralDemo}
                        onChange={(event) =>
                          setForm((prev) =>
                            prev.model3d
                              ? {
                                  ...prev,
                                  model3d: {
                                    ...prev.model3d,
                                    isProceduralDemo: event.target.checked,
                                  },
                                }
                              : prev
                          )
                        }
                        className="h-4 w-4 accent-[#9c7a4c]"
                      />
                      Signaler comme modèle 3D de démonstration
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* Modale confirmation suppression */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        size="sm"
        title="Supprimer le produit"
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
          Cette action supprimera la fiche produit, ses variantes de stock et son association
          3D du catalogue.
        </p>
      </Modal>
    </div>
  );
}
