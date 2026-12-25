import crypto from "node:crypto";
import { isSupabaseConfigured } from "@/lib/config";
import {
  DEFAULT_SHIPPING_FEE_EUR,
  FREE_SHIPPING_THRESHOLD_EUR,
  PAGINATION,
} from "@/lib/constants";
import {
  DEMO_SOURCE_WARNING,
  mutateDemoDb,
  readDemoDb,
} from "@/lib/data/demo-store";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { generateReference, slugify } from "@/lib/utils";
import { buildWhatsAppCartUrl } from "@/lib/whatsapp";
import type {
  Appointment,
  AppointmentStatus,
  Category,
  Collection,
  ContactMessage,
  CreateAppointmentInput,
  CreateContactMessageInput,
  CreateOrderInput,
  DataSourceKind,
  Order,
  OrderItem,
  OrderStatus,
  PaginatedResult,
  PaymentStatus,
  Product,
  Product3DModel,
  ProductColor,
  ProductFilters,
  ProductImage,
  ProductSize,
  ProductVariant,
  StoreSettings,
} from "@/types";

export interface RepoResult<T> {
  data: T;
  source: DataSourceKind;
  warning?: string;
}

/* -------------------------------------------------------------------------- */
/*                       Helpers de mapping Supabase                          */
/* -------------------------------------------------------------------------- */

function getActiveSource(): DataSourceKind {
  return isSupabaseConfigured() ? "supabase" : "demo";
}

function demoResult<T>(data: T): RepoResult<T> {
  return {
    data,
    source: "demo",
    warning: DEMO_SOURCE_WARNING,
  };
}

function supabaseResult<T>(data: T): RepoResult<T> {
  return { data, source: "supabase" };
}

function mapCategoryRow(row: Record<string, unknown>, productCount?: number): Category {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: row.description ? String(row.description) : undefined,
    imageUrl: row.image_url ? String(row.image_url) : undefined,
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Boolean(row.is_active ?? true),
    productCount,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapCollectionRow(row: Record<string, unknown>): Collection {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    season: row.season ? String(row.season) : undefined,
    description: row.description ? String(row.description) : undefined,
    heroImageUrl: row.hero_image_url ? String(row.hero_image_url) : undefined,
    isFeatured: Boolean(row.is_featured ?? false),
    isActive: Boolean(row.is_active ?? true),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapSettingsRow(row: Record<string, unknown>): StoreSettings {
  return {
    name: String(row.name ?? "WEARHOUSE_229"),
    tagline: String(row.tagline ?? ""),
    logoUrl: String(row.logo_url ?? ""),
    whatsappNumber: String(row.whatsapp_number ?? ""),
    email: String(row.email ?? ""),
    phone: String(row.phone ?? ""),
    address: String(row.address ?? ""),
    city: String(row.city ?? ""),
    country: String(row.country ?? ""),
    openingHours: Array.isArray(row.opening_hours)
      ? (row.opening_hours as StoreSettings["openingHours"])
      : [],
    socials:
      row.socials && typeof row.socials === "object"
        ? (row.socials as StoreSettings["socials"])
        : {},
    heroTitle: String(row.hero_title ?? ""),
    heroSubtitle: String(row.hero_subtitle ?? ""),
    heroImageUrl: String(row.hero_image_url ?? ""),
    mapsEmbedUrl: String(row.maps_embed_url ?? ""),
    currency: row.currency === "XOF" ? "XOF" : "EUR",
    currencySymbol: String(row.currency_symbol ?? (row.currency === "XOF" ? "FCFA" : "€")),
    demoModeBanner: Boolean(row.demo_mode_banner ?? false),
  };
}

function mapProductRow(row: Record<string, unknown>): Product {
  const categoryRel = row.categories as { slug?: string } | null | undefined;
  const imagesRaw = (row.product_images as Record<string, unknown>[] | undefined) ?? [];
  const variantsRaw = (row.product_variants as Record<string, unknown>[] | undefined) ?? [];
  const modelRaw = Array.isArray(row.product_3d_models)
    ? (row.product_3d_models[0] as Record<string, unknown> | undefined)
    : (row.product_3d_models as Record<string, unknown> | null | undefined);
  const colProductsRaw =
    (row.collection_products as { collection_id: string }[] | undefined) ?? [];

  const images: ProductImage[] = imagesRaw
    .map((img) => ({
      id: String(img.id),
      productId: String(img.product_id),
      url: String(img.url),
      alt: String(img.alt ?? ""),
      colorId: img.color_id ? String(img.color_id) : undefined,
      isPrimary: Boolean(img.is_primary),
      sortOrder: Number(img.sort_order ?? 0),
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const variants: ProductVariant[] = variantsRaw.map((v) => {
    const inv = Array.isArray(v.inventory)
      ? (v.inventory[0] as { quantity?: number; reserved_quantity?: number } | undefined)
      : (v.inventory as { quantity?: number; reserved_quantity?: number } | null | undefined);
    const availableStock = Math.max(
      0,
      Number(inv?.quantity ?? 0) - Number(inv?.reserved_quantity ?? 0),
    );
    return {
      id: String(v.id),
      productId: String(v.product_id),
      sku: String(v.sku),
      colorId: String(v.color_id),
      sizeId: String(v.size_id),
      price: Number(v.price ?? 0),
      compareAtPrice:
        v.compare_at_price !== null && v.compare_at_price !== undefined
          ? Number(v.compare_at_price)
          : undefined,
      stock: availableStock,
      isAvailable: Boolean(v.is_available ?? true),
      imageUrl: v.image_url ? String(v.image_url) : undefined,
    };
  });

  const model3d: Product3DModel | undefined = modelRaw
    ? {
        id: String(modelRaw.id),
        productId: String(modelRaw.product_id),
        glbUrl: String(modelRaw.glb_url ?? ""),
        format: modelRaw.format === "gltf" ? "gltf" : "glb",
        isProceduralDemo: Boolean(modelRaw.is_procedural_demo),
        label: String(modelRaw.label ?? "Modèle 3D"),
        fabricType: String(modelRaw.fabric_type ?? "wool") as Product3DModel["fabricType"],
        defaultColorHex: String(modelRaw.default_color_hex ?? "#1C1B19"),
        scale: modelRaw.scale ? Number(modelRaw.scale) : undefined,
        yOffset: modelRaw.y_offset !== null && modelRaw.y_offset !== undefined ? Number(modelRaw.y_offset) : undefined,
        cameraTarget: Array.isArray(modelRaw.camera_target)
          ? (modelRaw.camera_target as [number, number, number])
          : undefined,
        cameraDistance: modelRaw.camera_distance ? Number(modelRaw.camera_distance) : undefined,
      }
    : undefined;

  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);

  return {
    id: String(row.id),
    slug: String(row.slug),
    sku: String(row.sku),
    name: String(row.name),
    shortDescription: String(row.short_description ?? ""),
    description: String(row.description ?? ""),
    price: Number(row.price ?? 0),
    compareAtPrice:
      row.compare_at_price !== null && row.compare_at_price !== undefined
        ? Number(row.compare_at_price)
        : undefined,
    currency: row.currency === "XOF" ? "XOF" : "EUR",
    categoryId: String(row.category_id),
    categorySlug: categoryRel?.slug ?? "",
    collectionIds: colProductsRaw.map((cp) => String(cp.collection_id)),
    fabricType: String(row.fabric_type ?? "wool") as Product["fabricType"],
    composition: String(row.composition ?? ""),
    careInstructions: Array.isArray(row.care_instructions)
      ? (row.care_instructions as string[])
      : [],
    origin: String(row.origin ?? "Atelier Paris"),
    fit: String(row.fit ?? "tailored") as Product["fit"],
    silhouette: String(row.silhouette ?? "coat") as Product["silhouette"],
    badge: row.badge ? (String(row.badge) as Product["badge"]) : undefined,
    isFeatured: Boolean(row.is_featured),
    isNew: Boolean(row.is_new),
    isActive: Boolean(row.is_active),
    images,
    model3d,
    colors: Array.isArray(row.colors) ? (row.colors as ProductColor[]) : [],
    sizes: Array.isArray(row.sizes) ? (row.sizes as ProductSize[]) : [],
    variants,
    totalStock,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapOrderRow(row: Record<string, unknown>): Order {
  const itemsRaw = (row.order_items as Record<string, unknown>[] | undefined) ?? [];
  return {
    id: String(row.id),
    reference: String(row.reference),
    status: String(row.status) as OrderStatus,
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone),
    shippingAddress: String(row.shipping_address),
    city: String(row.city),
    country: String(row.country),
    notes: row.notes ? String(row.notes) : undefined,
    paymentMethod: String(row.payment_method) as Order["paymentMethod"],
    paymentStatus: String(row.payment_status) as PaymentStatus,
    currency: row.currency === "XOF" ? "XOF" : "EUR",
    subtotal: Number(row.subtotal ?? 0),
    shippingFee: Number(row.shipping_fee ?? 0),
    discountAmount: Number(row.discount_amount ?? 0),
    total: Number(row.total ?? 0),
    whatsappUrl: row.whatsapp_url ? String(row.whatsapp_url) : undefined,
    items: itemsRaw.map((item) => ({
      id: String(item.id),
      orderId: String(item.order_id),
      productId: String(item.product_id ?? ""),
      variantId: String(item.variant_id ?? ""),
      sku: String(item.sku),
      productName: String(item.product_name),
      colorName: String(item.color_name ?? ""),
      colorHex: String(item.color_hex ?? "#1C1B19"),
      sizeCode: String(item.size_code ?? ""),
      unitPrice: Number(item.unit_price ?? 0),
      quantity: Number(item.quantity ?? 1),
      lineTotal: Number(item.line_total ?? 0),
      imageUrl: item.image_url ? String(item.image_url) : undefined,
    })),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapAppointmentRow(row: Record<string, unknown>): Appointment {
  return {
    id: String(row.id),
    reference: String(row.reference),
    status: String(row.status) as AppointmentStatus,
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone),
    preferredDate: String(row.preferred_date),
    preferredSlot: String(row.preferred_slot),
    serviceType: String(row.service_type) as Appointment["serviceType"],
    productIds: Array.isArray(row.product_ids)
      ? (row.product_ids as string[])
      : undefined,
    notes: row.notes ? String(row.notes) : undefined,
    adminNotes: row.admin_notes ? String(row.admin_notes) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapContactMessageRow(row: Record<string, unknown>): ContactMessage {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: row.phone ? String(row.phone) : undefined,
    subject: String(row.subject),
    message: String(row.message),
    isRead: Boolean(row.is_read),
    isArchived: Boolean(row.is_archived),
    createdAt: String(row.created_at),
    repliedAt: row.replied_at ? String(row.replied_at) : undefined,
  };
}

/* -------------------------------------------------------------------------- */
/*                       Filtrage & Tri en mémoire (démo)                     */
/* -------------------------------------------------------------------------- */

function filterAndPaginateProducts(
  allProducts: Product[],
  filters: ProductFilters = {},
): PaginatedResult<Product> {
  let list = allProducts.slice();

  if (!filters.includeInactive) {
    list = list.filter((p) => p.isActive);
  }
  if (filters.categorySlug) {
    list = list.filter((p) => p.categorySlug === filters.categorySlug);
  }
  if (filters.collectionId) {
    list = list.filter((p) => p.collectionIds.includes(filters.collectionId!));
  }
  if (filters.fabricType) {
    list = list.filter((p) => p.fabricType === filters.fabricType);
  }
  if (filters.silhouette) {
    list = list.filter((p) => p.silhouette === filters.silhouette);
  }
  if (filters.colorSlug) {
    const slug = filters.colorSlug.toLowerCase();
    list = list.filter((p) => p.colors.some((c) => c.slug.toLowerCase() === slug));
  }
  if (filters.sizeCode) {
    const code = filters.sizeCode.toUpperCase();
    list = list.filter((p) => p.sizes.some((s) => s.code.toUpperCase() === code));
  }
  if (typeof filters.minPrice === "number") {
    list = list.filter((p) => p.price >= filters.minPrice!);
  }
  if (typeof filters.maxPrice === "number") {
    list = list.filter((p) => p.price <= filters.maxPrice!);
  }
  if (filters.inStockOnly) {
    list = list.filter((p) => p.totalStock > 0);
  }
  if (filters.has3DModelOnly) {
    list = list.filter((p) => Boolean(p.model3d));
  }
  if (filters.featuredOnly) {
    list = list.filter((p) => p.isFeatured);
  }
  if (filters.newOnly) {
    list = list.filter((p) => p.isNew);
  }
  if (filters.query?.trim()) {
    const q = filters.query.trim().toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.fabricType.toLowerCase().includes(q) ||
        p.categorySlug.toLowerCase().includes(q),
    );
  }

  switch (filters.sort) {
    case "price_asc":
      list.sort((a, b) => a.price - b.price);
      break;
    case "price_desc":
      list.sort((a, b) => b.price - a.price);
      break;
    case "name_asc":
      list.sort((a, b) => a.name.localeCompare(b.name, "fr"));
      break;
    case "newest":
      list.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      break;
    case "featured":
    default:
      list.sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      break;
  }

  const page = Math.max(1, Math.floor(filters.page ?? 1));
  const pageSize = Math.min(
    PAGINATION.maxPageSize,
    Math.max(1, Math.floor(filters.pageSize ?? PAGINATION.defaultPageSize)),
  );
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;

  return {
    items: list.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}

const PRODUCT_SELECT = `
  *,
  categories ( id, slug, name ),
  product_images ( * ),
  product_3d_models ( * ),
  collection_products ( collection_id ),
  product_variants ( *, inventory ( quantity, reserved_quantity ) )
`;

/* -------------------------------------------------------------------------- */
/*                                 Produits                                   */
/* -------------------------------------------------------------------------- */

export interface ProductWriteInput {
  name: string;
  slug?: string;
  sku: string;
  shortDescription?: string;
  description?: string;
  price: number;
  compareAtPrice?: number | null;
  currency?: Product["currency"];
  categoryId: string;
  categorySlug?: string;
  collectionIds?: string[];
  fabricType?: Product["fabricType"];
  composition?: string;
  careInstructions?: string[];
  origin?: string;
  fit?: Product["fit"];
  silhouette?: Product["silhouette"];
  badge?: Product["badge"] | null;
  isFeatured?: boolean;
  isNew?: boolean;
  isActive?: boolean;
  images?: Array<{
    id?: string;
    url: string;
    alt?: string;
    colorId?: string;
    isPrimary?: boolean;
    sortOrder?: number;
  }>;
  model3d?: {
    id?: string;
    glbUrl?: string;
    format?: "glb" | "gltf";
    isProceduralDemo?: boolean;
    label?: string;
    fabricType?: Product["fabricType"];
    defaultColorHex?: string;
    scale?: number;
    yOffset?: number;
    cameraTarget?: [number, number, number];
    cameraDistance?: number;
  } | null;
  colors: ProductColor[];
  sizes: ProductSize[];
  variants?: Array<{
    id?: string;
    sku: string;
    colorId: string;
    sizeId: string;
    price: number;
    compareAtPrice?: number;
    stock: number;
    isAvailable?: boolean;
    imageUrl?: string;
  }>;
}

export async function getProducts(
  filters: ProductFilters = {},
): Promise<RepoResult<PaginatedResult<Product>>> {
  if (getActiveSource() === "supabase") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      let query = supabase.from("products").select(PRODUCT_SELECT);
      if (!filters.includeInactive) {
        query = query.eq("is_active", true);
      }
      const { data, error } = await query;
      if (error) {
        throw new Error(`Erreur lecture produits Supabase : ${error.message}`);
      }
      const mapped = (data ?? []).map((row) =>
        mapProductRow(row as Record<string, unknown>),
      );
      return supabaseResult(filterAndPaginateProducts(mapped, filters));
    }
  }

  const db = await readDemoDb();
  return demoResult(filterAndPaginateProducts(db.products, filters));
}

export async function getProductBySlug(
  slug: string,
  options?: { includeInactive?: boolean },
): Promise<RepoResult<Product | null>> {
  if (getActiveSource() === "supabase") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      let query = supabase
        .from("products")
        .select(PRODUCT_SELECT)
        .eq("slug", slug);
      if (!options?.includeInactive) {
        query = query.eq("is_active", true);
      }
      const { data, error } = await query.maybeSingle();
      if (error) {
        throw new Error(`Erreur lecture produit Supabase : ${error.message}`);
      }
      return supabaseResult(
        data ? mapProductRow(data as Record<string, unknown>) : null,
      );
    }
  }

  const db = await readDemoDb();
  const found = db.products.find(
    (p) => p.slug === slug && (options?.includeInactive || p.isActive),
  );
  return demoResult(found ? structuredClone(found) : null);
}

export async function getProductById(
  id: string,
  options?: { includeInactive?: boolean },
): Promise<RepoResult<Product | null>> {
  const cleanKey = id.trim();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      cleanKey,
    );

  if (getActiveSource() === "supabase") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      let query = supabase
        .from("products")
        .select(PRODUCT_SELECT)
        .eq(isUuid ? "id" : "slug", cleanKey);
      if (!options?.includeInactive) {
        query = query.eq("is_active", true);
      }
      const { data, error } = await query.maybeSingle();
      if (error) {
        throw new Error(`Erreur lecture produit Supabase : ${error.message}`);
      }
      return supabaseResult(
        data ? mapProductRow(data as Record<string, unknown>) : null,
      );
    }
  }

  const db = await readDemoDb();
  const found = db.products.find(
    (p) =>
      (p.id === cleanKey || p.slug === cleanKey) &&
      (options?.includeInactive || p.isActive),
  );
  return demoResult(found ? structuredClone(found) : null);
}

export async function createProduct(
  input: ProductWriteInput,
): Promise<RepoResult<Product>> {
  const now = new Date().toISOString();
  const slug = input.slug?.trim() || slugify(input.name);

  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { data: created, error } = await supabase
        .from("products")
        .insert({
          slug,
          sku: input.sku,
          name: input.name,
          short_description: input.shortDescription ?? "",
          description: input.description ?? "",
          price: input.price,
          compare_at_price: input.compareAtPrice ?? null,
          currency: input.currency ?? "EUR",
          category_id: input.categoryId,
          fabric_type: input.fabricType ?? "wool",
          composition: input.composition ?? "",
          care_instructions: input.careInstructions ?? [],
          origin: input.origin ?? "Atelier Paris",
          fit: input.fit ?? "tailored",
          silhouette: input.silhouette ?? "coat",
          badge: input.badge ?? null,
          colors: input.colors,
          sizes: input.sizes,
          is_featured: input.isFeatured ?? false,
          is_new: input.isNew ?? false,
          is_active: input.isActive ?? true,
        })
        .select("id")
        .single();

      if (error || !created) {
        throw new Error(`Erreur création produit Supabase : ${error?.message ?? "inconnu"}`);
      }

      const productId = String(created.id);

      if (input.images?.length) {
        await supabase.from("product_images").insert(
          input.images.map((img, idx) => ({
            product_id: productId,
            url: img.url,
            alt: img.alt ?? input.name,
            color_id: img.colorId ?? null,
            is_primary: img.isPrimary ?? idx === 0,
            sort_order: img.sortOrder ?? idx,
          })),
        );
      }

      if (input.collectionIds?.length) {
        await supabase.from("collection_products").insert(
          input.collectionIds.map((collectionId, idx) => ({
            collection_id: collectionId,
            product_id: productId,
            sort_order: idx,
          })),
        );
      }

      if (input.model3d) {
        await supabase.from("product_3d_models").insert({
          product_id: productId,
          glb_url: input.model3d.glbUrl ?? "",
          format: input.model3d.format ?? "glb",
          is_procedural_demo: input.model3d.isProceduralDemo ?? true,
          label: input.model3d.label ?? `Aperçu 3D ${input.name}`,
          fabric_type: input.model3d.fabricType ?? input.fabricType ?? "wool",
          default_color_hex:
            input.model3d.defaultColorHex ?? input.colors[0]?.hex ?? "#1C1B19",
          scale: input.model3d.scale ?? 1,
          y_offset: input.model3d.yOffset ?? 0,
          camera_target: input.model3d.cameraTarget ?? null,
          camera_distance: input.model3d.cameraDistance ?? null,
        });
      }

      if (input.variants?.length) {
        for (const v of input.variants) {
          const color = input.colors.find((c) => c.id === v.colorId);
          const size = input.sizes.find((s) => s.id === v.sizeId);
          const { data: insertedVariant } = await supabase
            .from("product_variants")
            .insert({
              product_id: productId,
              sku: v.sku,
              color_id: v.colorId,
              color_name: color?.name ?? v.colorId,
              color_hex: color?.hex ?? "#1C1B19",
              size_id: v.sizeId,
              size_code: size?.code ?? v.sizeId,
              price: v.price,
              compare_at_price: v.compareAtPrice ?? null,
              image_url: v.imageUrl ?? null,
              is_available: v.isAvailable ?? true,
            })
            .select("id")
            .single();

          if (insertedVariant) {
            await supabase.from("inventory").insert({
              variant_id: insertedVariant.id,
              quantity: Math.max(0, v.stock),
              reserved_quantity: 0,
              low_stock_threshold: 2,
            });
          }
        }
      }

      const reloaded = await getProductById(productId, { includeInactive: true });
      if (!reloaded.data) {
        throw new Error("Produit créé mais introuvable lors de la relecture.");
      }
      return supabaseResult(reloaded.data);
    }
  }

  const created = await mutateDemoDb((db) => {
    const productId = `prod-${crypto.randomUUID().slice(0, 8)}`;
    const category = db.categories.find((c) => c.id === input.categoryId);
    const uniqueSlug = db.products.some((p) => p.slug === slug)
      ? `${slug}-${crypto.randomBytes(2).toString("hex")}`
      : slug;

    const images: ProductImage[] = (input.images ?? []).map((img, idx) => ({
      id: img.id ?? `img-${crypto.randomUUID().slice(0, 8)}`,
      productId,
      url: img.url,
      alt: img.alt ?? input.name,
      colorId: img.colorId,
      isPrimary: img.isPrimary ?? idx === 0,
      sortOrder: img.sortOrder ?? idx,
    }));

    const variants: ProductVariant[] =
      input.variants && input.variants.length > 0
        ? input.variants.map((v) => ({
            id: v.id ?? `var-${crypto.randomUUID().slice(0, 8)}`,
            productId,
            sku: v.sku,
            colorId: v.colorId,
            sizeId: v.sizeId,
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            stock: Math.max(0, v.stock),
            isAvailable: v.isAvailable ?? true,
            imageUrl: v.imageUrl,
          }))
        : input.colors.flatMap((color) =>
            input.sizes.map((size) => ({
              id: `var-${crypto.randomUUID().slice(0, 8)}`,
              productId,
              sku: `${input.sku}-${color.slug.slice(0, 3).toUpperCase()}-${size.code}`,
              colorId: color.id,
              sizeId: size.id,
              price: input.price,
              compareAtPrice: input.compareAtPrice ?? undefined,
              stock: 5,
              isAvailable: true,
            })),
          );

    const model3d: Product3DModel | undefined = input.model3d
      ? {
          id: input.model3d.id ?? `m3d-${crypto.randomUUID().slice(0, 8)}`,
          productId,
          glbUrl: input.model3d.glbUrl ?? "",
          format: input.model3d.format ?? "glb",
          isProceduralDemo: input.model3d.isProceduralDemo ?? true,
          label: input.model3d.label ?? `Aperçu 3D ${input.name}`,
          fabricType: input.model3d.fabricType ?? input.fabricType ?? "wool",
          defaultColorHex:
            input.model3d.defaultColorHex ?? input.colors[0]?.hex ?? "#1C1B19",
          scale: input.model3d.scale,
          yOffset: input.model3d.yOffset,
          cameraTarget: input.model3d.cameraTarget,
          cameraDistance: input.model3d.cameraDistance,
        }
      : undefined;

    const product: Product = {
      id: productId,
      slug: uniqueSlug,
      sku: input.sku,
      name: input.name,
      shortDescription: input.shortDescription ?? "",
      description: input.description ?? "",
      price: input.price,
      compareAtPrice: input.compareAtPrice ?? undefined,
      currency: input.currency ?? "EUR",
      categoryId: input.categoryId,
      categorySlug: input.categorySlug ?? category?.slug ?? "",
      collectionIds: input.collectionIds ?? [],
      fabricType: input.fabricType ?? "wool",
      composition: input.composition ?? "",
      careInstructions: input.careInstructions ?? [],
      origin: input.origin ?? "Atelier Paris",
      fit: input.fit ?? "tailored",
      silhouette: input.silhouette ?? "coat",
      badge: input.badge ?? undefined,
      isFeatured: input.isFeatured ?? false,
      isNew: input.isNew ?? false,
      isActive: input.isActive ?? true,
      images,
      model3d,
      colors: input.colors,
      sizes: input.sizes,
      variants,
      totalStock: variants.reduce((sum, v) => sum + v.stock, 0),
      createdAt: now,
      updatedAt: now,
    };

    db.products.unshift(product);
    return structuredClone(product);
  });

  return demoResult(created);
}

export async function updateProduct(
  id: string,
  patch: Partial<ProductWriteInput>,
): Promise<RepoResult<Product | null>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const payload: Record<string, unknown> = {};
      if (patch.name !== undefined) payload.name = patch.name;
      if (patch.slug !== undefined) payload.slug = patch.slug;
      if (patch.sku !== undefined) payload.sku = patch.sku;
      if (patch.shortDescription !== undefined) payload.short_description = patch.shortDescription;
      if (patch.description !== undefined) payload.description = patch.description;
      if (patch.price !== undefined) payload.price = patch.price;
      if (patch.compareAtPrice !== undefined) payload.compare_at_price = patch.compareAtPrice;
      if (patch.currency !== undefined) payload.currency = patch.currency;
      if (patch.categoryId !== undefined) payload.category_id = patch.categoryId;
      if (patch.fabricType !== undefined) payload.fabric_type = patch.fabricType;
      if (patch.composition !== undefined) payload.composition = patch.composition;
      if (patch.careInstructions !== undefined) payload.care_instructions = patch.careInstructions;
      if (patch.origin !== undefined) payload.origin = patch.origin;
      if (patch.fit !== undefined) payload.fit = patch.fit;
      if (patch.silhouette !== undefined) payload.silhouette = patch.silhouette;
      if (patch.badge !== undefined) payload.badge = patch.badge;
      if (patch.colors !== undefined) payload.colors = patch.colors;
      if (patch.sizes !== undefined) payload.sizes = patch.sizes;
      if (patch.isFeatured !== undefined) payload.is_featured = patch.isFeatured;
      if (patch.isNew !== undefined) payload.is_new = patch.isNew;
      if (patch.isActive !== undefined) payload.is_active = patch.isActive;

      if (Object.keys(payload).length > 0) {
        const { error } = await supabase.from("products").update(payload).eq("id", id);
        if (error) {
          throw new Error(`Erreur mise à jour produit Supabase : ${error.message}`);
        }
      }

      if (patch.collectionIds !== undefined) {
        await supabase.from("collection_products").delete().eq("product_id", id);
        if (patch.collectionIds.length > 0) {
          await supabase.from("collection_products").insert(
            patch.collectionIds.map((collectionId, idx) => ({
              collection_id: collectionId,
              product_id: id,
              sort_order: idx,
            })),
          );
        }
      }

      if (patch.images !== undefined) {
        await supabase.from("product_images").delete().eq("product_id", id);
        if (patch.images.length > 0) {
          await supabase.from("product_images").insert(
            patch.images.map((img, idx) => ({
              product_id: id,
              url: img.url,
              alt: img.alt ?? "",
              color_id: img.colorId ?? null,
              is_primary: img.isPrimary ?? idx === 0,
              sort_order: img.sortOrder ?? idx,
            })),
          );
        }
      }

      if (patch.model3d !== undefined) {
        if (patch.model3d === null) {
          await supabase.from("product_3d_models").delete().eq("product_id", id);
        } else {
          await supabase.from("product_3d_models").upsert(
            {
              product_id: id,
              glb_url: patch.model3d.glbUrl ?? "",
              format: patch.model3d.format ?? "glb",
              is_procedural_demo: patch.model3d.isProceduralDemo ?? true,
              label: patch.model3d.label ?? "Modèle 3D",
              fabric_type: patch.model3d.fabricType ?? "wool",
              default_color_hex: patch.model3d.defaultColorHex ?? "#1C1B19",
              scale: patch.model3d.scale ?? 1,
              y_offset: patch.model3d.yOffset ?? 0,
              camera_target: patch.model3d.cameraTarget ?? null,
              camera_distance: patch.model3d.cameraDistance ?? null,
            },
            { onConflict: "product_id" },
          );
        }
      }

      const reloaded = await getProductById(id, { includeInactive: true });
      return supabaseResult(reloaded.data);
    }
  }

  const updated = await mutateDemoDb((db) => {
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;

    const current = db.products[idx];
    const nextCategory = patch.categoryId
      ? db.categories.find((c) => c.id === patch.categoryId)
      : undefined;

    const nextImages: ProductImage[] = patch.images
      ? patch.images.map((img, i) => ({
          id: img.id ?? `img-${crypto.randomUUID().slice(0, 8)}`,
          productId: current.id,
          url: img.url,
          alt: img.alt ?? current.name,
          colorId: img.colorId,
          isPrimary: img.isPrimary ?? i === 0,
          sortOrder: img.sortOrder ?? i,
        }))
      : current.images;

    const nextVariants: ProductVariant[] = patch.variants
      ? patch.variants.map((v) => ({
          id: v.id ?? `var-${crypto.randomUUID().slice(0, 8)}`,
          productId: current.id,
          sku: v.sku,
          colorId: v.colorId,
          sizeId: v.sizeId,
          price: v.price,
          compareAtPrice: v.compareAtPrice,
          stock: Math.max(0, v.stock),
          isAvailable: v.isAvailable ?? true,
          imageUrl: v.imageUrl,
        }))
      : current.variants;

    const nextModel3d: Product3DModel | undefined =
      patch.model3d === null
        ? undefined
        : patch.model3d
          ? {
              id: patch.model3d.id ?? current.model3d?.id ?? `m3d-${crypto.randomUUID().slice(0, 8)}`,
              productId: current.id,
              glbUrl: patch.model3d.glbUrl ?? current.model3d?.glbUrl ?? "",
              format: patch.model3d.format ?? current.model3d?.format ?? "glb",
              isProceduralDemo:
                patch.model3d.isProceduralDemo ?? current.model3d?.isProceduralDemo ?? true,
              label: patch.model3d.label ?? current.model3d?.label ?? `Aperçu 3D ${current.name}`,
              fabricType:
                patch.model3d.fabricType ?? current.model3d?.fabricType ?? current.fabricType,
              defaultColorHex:
                patch.model3d.defaultColorHex ??
                current.model3d?.defaultColorHex ??
                "#1C1B19",
              scale: patch.model3d.scale ?? current.model3d?.scale,
              yOffset: patch.model3d.yOffset ?? current.model3d?.yOffset,
              cameraTarget: patch.model3d.cameraTarget ?? current.model3d?.cameraTarget,
              cameraDistance: patch.model3d.cameraDistance ?? current.model3d?.cameraDistance,
            }
          : current.model3d;

    const next: Product = {
      ...current,
      name: patch.name ?? current.name,
      slug: patch.slug ?? current.slug,
      sku: patch.sku ?? current.sku,
      shortDescription: patch.shortDescription ?? current.shortDescription,
      description: patch.description ?? current.description,
      price: patch.price ?? current.price,
      compareAtPrice:
        patch.compareAtPrice === null
          ? undefined
          : patch.compareAtPrice ?? current.compareAtPrice,
      currency: patch.currency ?? current.currency,
      categoryId: patch.categoryId ?? current.categoryId,
      categorySlug: patch.categorySlug ?? nextCategory?.slug ?? current.categorySlug,
      collectionIds: patch.collectionIds ?? current.collectionIds,
      fabricType: patch.fabricType ?? current.fabricType,
      composition: patch.composition ?? current.composition,
      careInstructions: patch.careInstructions ?? current.careInstructions,
      origin: patch.origin ?? current.origin,
      fit: patch.fit ?? current.fit,
      silhouette: patch.silhouette ?? current.silhouette,
      badge: patch.badge === null ? undefined : patch.badge ?? current.badge,
      isFeatured: patch.isFeatured ?? current.isFeatured,
      isNew: patch.isNew ?? current.isNew,
      isActive: patch.isActive ?? current.isActive,
      images: nextImages,
      model3d: nextModel3d,
      colors: patch.colors ?? current.colors,
      sizes: patch.sizes ?? current.sizes,
      variants: nextVariants,
      totalStock: nextVariants.reduce((sum, v) => sum + v.stock, 0),
      updatedAt: new Date().toISOString(),
    };

    db.products[idx] = next;
    return structuredClone(next);
  });

  return demoResult(updated);
}

export async function deleteProduct(id: string): Promise<RepoResult<boolean>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { error, count } = await supabase
        .from("products")
        .delete({ count: "exact" })
        .eq("id", id);
      if (error) {
        throw new Error(`Erreur suppression produit Supabase : ${error.message}`);
      }
      return supabaseResult((count ?? 0) > 0);
    }
  }

  const deleted = await mutateDemoDb((db) => {
    const before = db.products.length;
    db.products = db.products.filter((p) => p.id !== id);
    return db.products.length < before;
  });

  return demoResult(deleted);
}

/* -------------------------------------------------------------------------- */
/*                                Catégories                                  */
/* -------------------------------------------------------------------------- */

export async function getCategories(options?: {
  includeInactive?: boolean;
}): Promise<RepoResult<Category[]>> {
  if (getActiveSource() === "supabase") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      let query = supabase
        .from("categories")
        .select("*")
        .order("sort_order", { ascending: true });
      if (!options?.includeInactive) {
        query = query.eq("is_active", true);
      }
      const { data, error } = await query;
      if (error) {
        throw new Error(`Erreur lecture catégories Supabase : ${error.message}`);
      }

      const { data: prodCounts } = await supabase
        .from("products")
        .select("category_id")
        .eq("is_active", true);

      const countMap = new Map<string, number>();
      for (const row of prodCounts ?? []) {
        const key = String(row.category_id);
        countMap.set(key, (countMap.get(key) ?? 0) + 1);
      }

      return supabaseResult(
        (data ?? []).map((row) =>
          mapCategoryRow(
            row as Record<string, unknown>,
            countMap.get(String(row.id)) ?? 0,
          ),
        ),
      );
    }
  }

  const db = await readDemoDb();
  const list = db.categories
    .filter((c) => options?.includeInactive || c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({
      ...c,
      productCount: db.products.filter((p) => p.isActive && p.categoryId === c.id)
        .length,
    }));

  return demoResult(structuredClone(list));
}

/* -------------------------------------------------------------------------- */
/*                                Collections                                 */
/* -------------------------------------------------------------------------- */

export interface CollectionWriteInput {
  name: string;
  slug?: string;
  season?: string;
  description?: string;
  heroImageUrl?: string;
  isFeatured?: boolean;
  isActive?: boolean;
  sortOrder?: number;
  productIds?: string[];
}

export async function getCollections(options?: {
  includeInactive?: boolean;
}): Promise<RepoResult<Collection[]>> {
  if (getActiveSource() === "supabase") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      let query = supabase
        .from("collections")
        .select("*")
        .order("sort_order", { ascending: true });
      if (!options?.includeInactive) {
        query = query.eq("is_active", true);
      }
      const { data, error } = await query;
      if (error) {
        throw new Error(`Erreur lecture collections Supabase : ${error.message}`);
      }
      return supabaseResult(
        (data ?? []).map((row) => mapCollectionRow(row as Record<string, unknown>)),
      );
    }
  }

  const db = await readDemoDb();
  const list = db.collections
    .filter((c) => options?.includeInactive || c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return demoResult(structuredClone(list));
}

export async function getCollectionById(
  idOrSlug: string,
  options?: { includeInactive?: boolean },
): Promise<RepoResult<Collection | null>> {
  const cleanKey = idOrSlug.trim();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      cleanKey,
    );

  if (getActiveSource() === "supabase") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      let query = supabase
        .from("collections")
        .select("*")
        .eq(isUuid ? "id" : "slug", cleanKey);
      if (!options?.includeInactive) {
        query = query.eq("is_active", true);
      }
      const { data, error } = await query.maybeSingle();
      if (error) {
        throw new Error(`Erreur lecture collection Supabase : ${error.message}`);
      }
      return supabaseResult(
        data ? mapCollectionRow(data as Record<string, unknown>) : null,
      );
    }
  }

  const db = await readDemoDb();
  const found = db.collections.find(
    (c) =>
      (c.id === cleanKey || c.slug === cleanKey) &&
      (options?.includeInactive || c.isActive),
  );
  return demoResult(found ? structuredClone(found) : null);
}

export async function createCollection(
  input: CollectionWriteInput,
): Promise<RepoResult<Collection>> {
  const slug = input.slug?.trim() || slugify(input.name);
  const now = new Date().toISOString();

  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { data, error } = await supabase
        .from("collections")
        .insert({
          slug,
          name: input.name,
          season: input.season ?? null,
          description: input.description ?? null,
          hero_image_url: input.heroImageUrl ?? null,
          is_featured: input.isFeatured ?? false,
          is_active: input.isActive ?? true,
          sort_order: input.sortOrder ?? 0,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(`Erreur création collection Supabase : ${error?.message ?? "inconnu"}`);
      }

      if (input.productIds?.length) {
        await supabase.from("collection_products").insert(
          input.productIds.map((productId, idx) => ({
            collection_id: data.id,
            product_id: productId,
            sort_order: idx,
          })),
        );
      }

      return supabaseResult(mapCollectionRow(data as Record<string, unknown>));
    }
  }

  const created = await mutateDemoDb((db) => {
    const uniqueSlug = db.collections.some((c) => c.slug === slug)
      ? `${slug}-${crypto.randomBytes(2).toString("hex")}`
      : slug;
    const collection: Collection = {
      id: `col-${crypto.randomUUID().slice(0, 8)}`,
      slug: uniqueSlug,
      name: input.name,
      season: input.season,
      description: input.description,
      heroImageUrl: input.heroImageUrl,
      isFeatured: input.isFeatured ?? false,
      isActive: input.isActive ?? true,
      sortOrder: input.sortOrder ?? db.collections.length + 1,
      createdAt: now,
      updatedAt: now,
    };
    db.collections.push(collection);
    if (input.productIds?.length) {
      for (const product of db.products) {
        if (input.productIds.includes(product.id) && !product.collectionIds.includes(collection.id)) {
          product.collectionIds.push(collection.id);
        }
      }
    }
    return structuredClone(collection);
  });

  return demoResult(created);
}

export async function updateCollection(
  id: string,
  patch: Partial<CollectionWriteInput>,
): Promise<RepoResult<Collection | null>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const payload: Record<string, unknown> = {};
      if (patch.name !== undefined) payload.name = patch.name;
      if (patch.slug !== undefined) payload.slug = patch.slug;
      if (patch.season !== undefined) payload.season = patch.season;
      if (patch.description !== undefined) payload.description = patch.description;
      if (patch.heroImageUrl !== undefined) payload.hero_image_url = patch.heroImageUrl;
      if (patch.isFeatured !== undefined) payload.is_featured = patch.isFeatured;
      if (patch.isActive !== undefined) payload.is_active = patch.isActive;
      if (patch.sortOrder !== undefined) payload.sort_order = patch.sortOrder;

      const { data, error } = await supabase
        .from("collections")
        .update(payload)
        .eq("id", id)
        .select("*")
        .maybeSingle();

      if (error) {
        throw new Error(`Erreur mise à jour collection Supabase : ${error.message}`);
      }

      if (data && patch.productIds !== undefined) {
        await supabase.from("collection_products").delete().eq("collection_id", id);
        if (patch.productIds.length > 0) {
          await supabase.from("collection_products").insert(
            patch.productIds.map((productId, idx) => ({
              collection_id: id,
              product_id: productId,
              sort_order: idx,
            })),
          );
        }
      }

      return supabaseResult(
        data ? mapCollectionRow(data as Record<string, unknown>) : null,
      );
    }
  }

  const updated = await mutateDemoDb((db) => {
    const idx = db.collections.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const current = db.collections[idx];
    const next: Collection = {
      ...current,
      name: patch.name ?? current.name,
      slug: patch.slug ?? current.slug,
      season: patch.season ?? current.season,
      description: patch.description ?? current.description,
      heroImageUrl: patch.heroImageUrl ?? current.heroImageUrl,
      isFeatured: patch.isFeatured ?? current.isFeatured,
      isActive: patch.isActive ?? current.isActive,
      sortOrder: patch.sortOrder ?? current.sortOrder,
      updatedAt: new Date().toISOString(),
    };
    db.collections[idx] = next;
    return structuredClone(next);
  });

  return demoResult(updated);
}

export async function deleteCollection(id: string): Promise<RepoResult<boolean>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { error, count } = await supabase
        .from("collections")
        .delete({ count: "exact" })
        .eq("id", id);
      if (error) {
        throw new Error(`Erreur suppression collection Supabase : ${error.message}`);
      }
      return supabaseResult((count ?? 0) > 0);
    }
  }

  const deleted = await mutateDemoDb((db) => {
    const before = db.collections.length;
    db.collections = db.collections.filter((c) => c.id !== id);
    for (const product of db.products) {
      product.collectionIds = product.collectionIds.filter((cid) => cid !== id);
    }
    return db.collections.length < before;
  });

  return demoResult(deleted);
}

/* -------------------------------------------------------------------------- */
/*                                 Commandes                                  */
/* -------------------------------------------------------------------------- */

export async function getOrders(): Promise<RepoResult<Order[]>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at", { ascending: false });
      if (error) {
        throw new Error(`Erreur lecture commandes Supabase : ${error.message}`);
      }
      return supabaseResult(
        (data ?? []).map((row) => mapOrderRow(row as Record<string, unknown>)),
      );
    }
  }

  const db = await readDemoDb();
  const sorted = db.orders
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return demoResult(structuredClone(sorted));
}

export async function getOrderById(id: string): Promise<RepoResult<Order | null>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("id", id)
        .maybeSingle();
      if (error) {
        throw new Error(`Erreur lecture commande Supabase : ${error.message}`);
      }
      return supabaseResult(
        data ? mapOrderRow(data as Record<string, unknown>) : null,
      );
    }
  }

  const db = await readDemoDb();
  const found = db.orders.find((o) => o.id === id || o.reference === id);
  return demoResult(found ? structuredClone(found) : null);
}

/**
 * Crée une nouvelle demande de commande en recalculant TOUS les prix côté serveur.
 * Le statut initial est TOUJOURS `pending` et paymentStatus `unpaid` (aucun faux paiement).
 */
export async function createOrder(
  input: CreateOrderInput,
): Promise<RepoResult<Order>> {
  const settingsRes = await getStoreSettings();
  const settings = settingsRes.data;
  const reference = generateReference("W229-CMD");
  const now = new Date().toISOString();

  // Résolution des lignes produits côté serveur (source autoritative)
  const resolvedItems: Omit<OrderItem, "id" | "orderId">[] = [];
  let subtotal = 0;

  for (const line of input.items) {
    const prodRes = await getProductById(line.productId, { includeInactive: false });
    const product = prodRes.data;
    if (!product) {
      throw new Error(`Produit introuvable ou indisponible (${line.productId}).`);
    }

    const variant =
      product.variants.find((v) => v.id === line.variantId) ??
      product.variants[0];

    if (!variant) {
      throw new Error(`Variante introuvable pour le produit ${product.name}.`);
    }

    const color = product.colors.find((c) => c.id === variant.colorId);
    const size = product.sizes.find((s) => s.id === variant.sizeId);
    const primaryImage =
      product.images.find((img) => img.isPrimary)?.url ?? product.images[0]?.url;

    const unitPrice = Number(variant.price ?? product.price);
    const quantity = Math.max(1, Math.floor(line.quantity));
    const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
    subtotal += lineTotal;

    resolvedItems.push({
      productId: product.id,
      variantId: variant.id,
      sku: variant.sku || product.sku,
      productName: product.name,
      colorName: color?.name ?? variant.colorId,
      colorHex: color?.hex ?? "#1C1B19",
      sizeCode: size?.code ?? variant.sizeId,
      unitPrice,
      quantity,
      lineTotal,
      imageUrl: variant.imageUrl ?? primaryImage,
    });
  }

  subtotal = Math.round(subtotal * 100) / 100;
  const shippingFee =
    subtotal >= FREE_SHIPPING_THRESHOLD_EUR ? 0 : DEFAULT_SHIPPING_FEE_EUR;
  const discountAmount = 0;
  const total = Math.round((subtotal + shippingFee - discountAmount) * 100) / 100;
  const currency = settings.currency ?? "EUR";

  const whatsappUrl = buildWhatsAppCartUrl({
    whatsappNumber: settings.whatsappNumber,
    orderReference: reference,
    customerName: input.customerName,
    customerCity: input.city,
    notes: input.notes,
    currency,
    items: resolvedItems.map((i) => ({
      name: i.productName,
      sku: i.sku,
      price: i.unitPrice,
      currency,
      quantity: i.quantity,
      sizeCode: i.sizeCode,
      colorName: i.colorName,
    })),
  });

  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { data: createdOrder, error: orderError } = await supabase
        .from("orders")
        .insert({
          reference,
          status: "pending",
          customer_name: input.customerName,
          customer_email: input.customerEmail,
          customer_phone: input.customerPhone,
          shipping_address: input.shippingAddress,
          city: input.city,
          country: input.country,
          notes: input.notes ?? null,
          payment_method: input.paymentMethod,
          payment_status: "unpaid",
          currency,
          subtotal,
          shipping_fee: shippingFee,
          discount_amount: discountAmount,
          total,
          whatsapp_url: whatsappUrl,
        })
        .select("*")
        .single();

      if (orderError || !createdOrder) {
        throw new Error(`Erreur création commande Supabase : ${orderError?.message ?? "inconnu"}`);
      }

      const { error: itemsError } = await supabase.from("order_items").insert(
        resolvedItems.map((item) => ({
          order_id: createdOrder.id,
          product_id: item.productId || null,
          variant_id: item.variantId || null,
          sku: item.sku,
          product_name: item.productName,
          color_name: item.colorName,
          color_hex: item.colorHex,
          size_code: item.sizeCode,
          unit_price: item.unitPrice,
          quantity: item.quantity,
          line_total: item.lineTotal,
          image_url: item.imageUrl ?? null,
        })),
      );

      if (itemsError) {
        throw new Error(`Erreur création lignes commande Supabase : ${itemsError.message}`);
      }

      const reloaded = await getOrderById(String(createdOrder.id));
      if (!reloaded.data) {
        throw new Error("Commande créée mais introuvable lors de la relecture.");
      }
      return supabaseResult(reloaded.data);
    }
  }

  const created = await mutateDemoDb((db) => {
    const orderId = `ord-${crypto.randomUUID().slice(0, 8)}`;
    const order: Order = {
      id: orderId,
      reference,
      status: "pending",
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      shippingAddress: input.shippingAddress,
      city: input.city,
      country: input.country,
      notes: input.notes,
      paymentMethod: input.paymentMethod,
      paymentStatus: "unpaid",
      currency,
      subtotal,
      shippingFee,
      discountAmount,
      total,
      whatsappUrl,
      items: resolvedItems.map((item) => ({
        ...item,
        id: `oi-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
      })),
      createdAt: now,
      updatedAt: now,
    };

    db.orders.unshift(order);
    return structuredClone(order);
  });

  return demoResult(created);
}

export async function updateOrderStatus(
  id: string,
  patch: {
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    notes?: string;
  },
): Promise<RepoResult<Order | null>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const payload: Record<string, unknown> = {};
      if (patch.status !== undefined) payload.status = patch.status;
      if (patch.paymentStatus !== undefined) payload.payment_status = patch.paymentStatus;
      if (patch.notes !== undefined) payload.notes = patch.notes;

      const { data, error } = await supabase
        .from("orders")
        .update(payload)
        .eq("id", id)
        .select("*, order_items(*)")
        .maybeSingle();

      if (error) {
        throw new Error(`Erreur mise à jour commande Supabase : ${error.message}`);
      }

      return supabaseResult(
        data ? mapOrderRow(data as Record<string, unknown>) : null,
      );
    }
  }

  const updated = await mutateDemoDb((db) => {
    const idx = db.orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    const current = db.orders[idx];
    const next: Order = {
      ...current,
      status: patch.status ?? current.status,
      paymentStatus: patch.paymentStatus ?? current.paymentStatus,
      notes: patch.notes ?? current.notes,
      updatedAt: new Date().toISOString(),
    };
    db.orders[idx] = next;
    return structuredClone(next);
  });

  return demoResult(updated);
}

/* -------------------------------------------------------------------------- */
/*                                Rendez-vous                                 */
/* -------------------------------------------------------------------------- */

export async function getAppointments(): Promise<RepoResult<Appointment[]>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        throw new Error(`Erreur lecture rendez-vous Supabase : ${error.message}`);
      }
      return supabaseResult(
        (data ?? []).map((row) =>
          mapAppointmentRow(row as Record<string, unknown>),
        ),
      );
    }
  }

  const db = await readDemoDb();
  const sorted = db.appointments
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return demoResult(structuredClone(sorted));
}

export async function getAppointmentById(
  id: string,
): Promise<RepoResult<Appointment | null>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) {
        throw new Error(`Erreur lecture rendez-vous Supabase : ${error.message}`);
      }
      return supabaseResult(
        data ? mapAppointmentRow(data as Record<string, unknown>) : null,
      );
    }
  }

  const db = await readDemoDb();
  const found = db.appointments.find((a) => a.id === id || a.reference === id);
  return demoResult(found ? structuredClone(found) : null);
}

/**
 * Crée une demande de rendez-vous.
 * RÈGLE MÉTIER STRICTE : le statut initial est TOUJOURS "pending"
 * (jamais auto-confirmé sans validation du vendeur).
 */
export async function createAppointment(
  input: CreateAppointmentInput,
): Promise<RepoResult<Appointment>> {
  const reference = generateReference("W229-RDV");
  const now = new Date().toISOString();

  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { data, error } = await supabase
        .from("appointments")
        .insert({
          reference,
          status: "pending",
          customer_name: input.customerName,
          customer_email: input.customerEmail,
          customer_phone: input.customerPhone,
          preferred_date: input.preferredDate,
          preferred_slot: input.preferredSlot,
          service_type: input.serviceType,
          product_ids: input.productIds ?? [],
          notes: input.notes ?? null,
          admin_notes: null,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(
          `Erreur création rendez-vous Supabase : ${error?.message ?? "inconnu"}`,
        );
      }

      return supabaseResult(mapAppointmentRow(data as Record<string, unknown>));
    }
  }

  const created = await mutateDemoDb((db) => {
    const appointment: Appointment = {
      id: `apt-${crypto.randomUUID().slice(0, 8)}`,
      reference,
      status: "pending",
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      preferredDate: input.preferredDate,
      preferredSlot: input.preferredSlot,
      serviceType: input.serviceType,
      productIds: input.productIds ?? [],
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
    };
    db.appointments.unshift(appointment);
    return structuredClone(appointment);
  });

  return demoResult(created);
}

export async function updateAppointmentStatus(
  id: string,
  patch: {
    status?: AppointmentStatus;
    adminNotes?: string;
    preferredDate?: string;
    preferredSlot?: string;
  },
): Promise<RepoResult<Appointment | null>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const payload: Record<string, unknown> = {};
      if (patch.status !== undefined) payload.status = patch.status;
      if (patch.adminNotes !== undefined) payload.admin_notes = patch.adminNotes;
      if (patch.preferredDate !== undefined) payload.preferred_date = patch.preferredDate;
      if (patch.preferredSlot !== undefined) payload.preferred_slot = patch.preferredSlot;

      const { data, error } = await supabase
        .from("appointments")
        .update(payload)
        .eq("id", id)
        .select("*")
        .maybeSingle();

      if (error) {
        throw new Error(`Erreur mise à jour rendez-vous Supabase : ${error.message}`);
      }

      return supabaseResult(
        data ? mapAppointmentRow(data as Record<string, unknown>) : null,
      );
    }
  }

  const updated = await mutateDemoDb((db) => {
    const idx = db.appointments.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    const current = db.appointments[idx];
    const next: Appointment = {
      ...current,
      status: patch.status ?? current.status,
      adminNotes: patch.adminNotes ?? current.adminNotes,
      preferredDate: patch.preferredDate ?? current.preferredDate,
      preferredSlot: patch.preferredSlot ?? current.preferredSlot,
      updatedAt: new Date().toISOString(),
    };
    db.appointments[idx] = next;
    return structuredClone(next);
  });

  return demoResult(updated);
}

/* -------------------------------------------------------------------------- */
/*                            Messages de contact                             */
/* -------------------------------------------------------------------------- */

export async function createContactMessage(
  input: CreateContactMessageInput,
): Promise<RepoResult<ContactMessage>> {
  const now = new Date().toISOString();

  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { data, error } = await supabase
        .from("contact_messages")
        .insert({
          name: input.name,
          email: input.email,
          phone: input.phone ?? null,
          subject: input.subject,
          message: input.message,
          is_read: false,
          is_archived: false,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(
          `Erreur création message de contact Supabase : ${error?.message ?? "inconnu"}`,
        );
      }

      return supabaseResult(
        mapContactMessageRow(data as Record<string, unknown>),
      );
    }
  }

  const created = await mutateDemoDb((db) => {
    const message: ContactMessage = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      email: input.email,
      phone: input.phone,
      subject: input.subject,
      message: input.message,
      isRead: false,
      isArchived: false,
      createdAt: now,
    };
    db.contactMessages.unshift(message);
    return structuredClone(message);
  });

  return demoResult(created);
}

export async function getContactMessages(): Promise<RepoResult<ContactMessage[]>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const { data, error } = await supabase
        .from("contact_messages")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        throw new Error(`Erreur lecture messages Supabase : ${error.message}`);
      }
      return supabaseResult(
        (data ?? []).map((row) =>
          mapContactMessageRow(row as Record<string, unknown>),
        ),
      );
    }
  }

  const db = await readDemoDb();
  const sorted = db.contactMessages
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return demoResult(structuredClone(sorted));
}

/* -------------------------------------------------------------------------- */
/*                           Paramètres boutique                              */
/* -------------------------------------------------------------------------- */

export async function getStoreSettings(): Promise<RepoResult<StoreSettings>> {
  if (getActiveSource() === "supabase") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("store_settings")
        .select("*")
        .eq("id", "default")
        .maybeSingle();
      if (error) {
        throw new Error(`Erreur lecture paramètres Supabase : ${error.message}`);
      }
      if (data) {
        return supabaseResult(mapSettingsRow(data as Record<string, unknown>));
      }
    }
  }

  const db = await readDemoDb();
  return demoResult(structuredClone(db.settings));
}

export async function updateStoreSettings(
  patch: Partial<StoreSettings>,
): Promise<RepoResult<StoreSettings>> {
  if (getActiveSource() === "supabase") {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (supabase) {
      const currentRes = await getStoreSettings();
      const merged: StoreSettings = {
        ...currentRes.data,
        ...patch,
        socials: {
          ...currentRes.data.socials,
          ...(patch.socials ?? {}),
        },
      };

      const { data, error } = await supabase
        .from("store_settings")
        .upsert(
          {
            id: "default",
            name: merged.name,
            tagline: merged.tagline,
            logo_url: merged.logoUrl,
            whatsapp_number: merged.whatsappNumber,
            email: merged.email,
            phone: merged.phone,
            address: merged.address,
            city: merged.city,
            country: merged.country,
            opening_hours: merged.openingHours,
            socials: merged.socials,
            hero_title: merged.heroTitle,
            hero_subtitle: merged.heroSubtitle,
            hero_image_url: merged.heroImageUrl,
            maps_embed_url: merged.mapsEmbedUrl,
            currency: merged.currency,
            currency_symbol: merged.currencySymbol,
            demo_mode_banner: merged.demoModeBanner,
          },
          { onConflict: "id" },
        )
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(
          `Erreur mise à jour paramètres Supabase : ${error?.message ?? "inconnu"}`,
        );
      }

      return supabaseResult(mapSettingsRow(data as Record<string, unknown>));
    }
  }

  const updated = await mutateDemoDb((db) => {
    db.settings = {
      ...db.settings,
      ...patch,
      socials: {
        ...db.settings.socials,
        ...(patch.socials ?? {}),
      },
    };
    return structuredClone(db.settings);
  });

  return demoResult(updated);
}
