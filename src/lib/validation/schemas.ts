import { z } from "zod";

/**
 * Buckets Supabase Storage autorisés (dupliqué ici pour garder schemas.ts
 * 100 % compatible côté client sans importer node:fs / next/headers).
 */
export const ALLOWED_STORAGE_BUCKETS = [
  "product-images",
  "product-models-3d",
  "collection-covers",
  "brand-assets",
  "fabric-textures",
] as const;

/* -------------------------------------------------------------------------- */
/*                                 Primitives                                 */
/* -------------------------------------------------------------------------- */

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) =>
      value === "" ||
      value.startsWith("/") ||
      value.startsWith("https://") ||
      value.startsWith("http://"),
    { message: "URL ou chemin relatif invalide." },
  )
  .optional();

export const currencyCodeSchema = z.enum(["EUR", "XOF"]);

export const fabricTypeSchema = z.enum([
  "cotton",
  "denim",
  "leather",
  "wool",
  "polyester",
  "linen",
  "silk",
  "cashmere",
]);

export const garmentSilhouetteSchema = z.enum([
  "coat",
  "denim_jacket",
  "leather_jacket",
  "shirt",
  "sweater",
  "trousers",
  "tshirt",
  "dress",
]);

export const garmentFitSchema = z.enum([
  "slim",
  "tailored",
  "regular",
  "relaxed",
  "oversized",
]);

export const productBadgeSchema = z.enum([
  "nouveau",
  "edition_limitee",
  "icone",
  "precommande",
  "sur_mesure",
]);

export const orderStatusSchema = z.enum([
  "pending",
  "whatsapp_sent",
  "confirmed",
  "preparing",
  "shipped",
  "completed",
  "cancelled",
]);

export const paymentMethodSchema = z.enum([
  "whatsapp",
  "cash_on_delivery",
  "mobile_money",
  "card",
  "bank_transfer",
]);

export const paymentStatusSchema = z.enum([
  "unpaid",
  "pending",
  "paid",
  "refunded",
  "failed",
]);

export const appointmentStatusSchema = z.enum([
  "pending",
  "approved",
  "declined",
  "completed",
  "cancelled",
]);

export const appointmentServiceTypeSchema = z.enum([
  "essayage_prive",
  "conseil_style",
  "prise_de_mesures",
  "retouches",
  "collection_privee",
]);

/* -------------------------------------------------------------------------- */
/*                            Produits & Variantes                            */
/* -------------------------------------------------------------------------- */

export const productColorSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(64),
  slug: z.string().trim().min(1).max(64).regex(slugRegex, "Slug de couleur invalide."),
  hex: z.string().trim().regex(hexColorRegex, "Code couleur hexadécimal invalide (#RRGGBB)."),
  fabricOverride: fabricTypeSchema.optional(),
  imageUrl: optionalUrlSchema,
  isDefault: z.boolean().optional(),
});

export const productSizeSchema = z.object({
  id: z.string().trim().min(1).max(64),
  code: z.string().trim().min(1).max(16),
  label: z.string().trim().min(1).max(64),
  measurements: z
    .object({
      chestCm: z.number().positive().max(250).optional(),
      waistCm: z.number().positive().max(250).optional(),
      hipCm: z.number().positive().max(250).optional(),
      lengthCm: z.number().positive().max(250).optional(),
      shoulderCm: z.number().positive().max(150).optional(),
    })
    .optional(),
  sortOrder: z.number().int().min(0).max(100),
});

export const productVariantInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  sku: z.string().trim().min(2).max(80),
  colorId: z.string().trim().min(1).max(64),
  sizeId: z.string().trim().min(1).max(64),
  price: z.number().min(0, "Le prix doit être positif ou nul.").max(1_000_000),
  compareAtPrice: z.number().min(0).max(1_000_000).optional(),
  stock: z.number().int().min(0, "Le stock ne peut pas être négatif.").max(100_000),
  isAvailable: z.boolean().default(true),
  imageUrl: optionalUrlSchema,
});

export const productImageInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  url: z
    .string()
    .trim()
    .min(1, "L'URL de l'image est requise.")
    .refine(
      (v) => v.startsWith("/") || v.startsWith("https://") || v.startsWith("http://"),
      "URL d'image invalide.",
    ),
  alt: z.string().trim().max(200).default(""),
  colorId: z.string().trim().max(64).optional(),
  isPrimary: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(200).default(0),
});

export const product3DModelInputSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  glbUrl: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || v.startsWith("/") || v.startsWith("https://") || v.startsWith("http://"),
      "URL du modèle 3D invalide.",
    )
    .default(""),
  format: z.enum(["glb", "gltf"]).default("glb"),
  isProceduralDemo: z.boolean().default(true),
  label: z.string().trim().min(1).max(120).default("Modèle 3D"),
  fabricType: fabricTypeSchema.default("wool"),
  defaultColorHex: z.string().trim().regex(hexColorRegex).default("#1C1B19"),
  scale: z.number().positive().max(20).optional(),
  yOffset: z.number().min(-10).max(10).optional(),
  cameraTarget: z.tuple([z.number(), z.number(), z.number()]).optional(),
  cameraDistance: z.number().positive().max(30).optional(),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères.").max(160),
  slug: z.string().trim().regex(slugRegex, "Le slug ne doit contenir que des lettres minuscules, chiffres et tirets.").max(160).optional(),
  sku: z.string().trim().min(2, "La référence SKU est requise.").max(64),
  shortDescription: z.string().trim().max(320).default(""),
  description: z.string().trim().max(4000).default(""),
  price: z.number().min(0, "Le prix doit être positif ou nul.").max(1_000_000),
  compareAtPrice: z.number().min(0).max(1_000_000).nullable().optional(),
  currency: currencyCodeSchema.default("EUR"),
  categoryId: z.string().trim().min(1, "La catégorie est requise.").max(100),
  categorySlug: z.string().trim().max(100).optional(),
  collectionIds: z.array(z.string().trim().min(1).max(100)).default([]),
  fabricType: fabricTypeSchema.default("wool"),
  composition: z.string().trim().max(300).default(""),
  careInstructions: z.array(z.string().trim().min(1).max(200)).default([]),
  origin: z.string().trim().max(160).default("Atelier Paris"),
  fit: garmentFitSchema.default("tailored"),
  silhouette: garmentSilhouetteSchema.default("coat"),
  badge: productBadgeSchema.nullable().optional(),
  isFeatured: z.boolean().default(false),
  isNew: z.boolean().default(false),
  isActive: z.boolean().default(true),
  images: z.array(productImageInputSchema).default([]),
  model3d: product3DModelInputSchema.nullable().optional(),
  colors: z.array(productColorSchema).min(1, "Ajoutez au moins une couleur.").max(24),
  sizes: z.array(productSizeSchema).min(1, "Ajoutez au moins une taille.").max(16),
  variants: z.array(productVariantInputSchema).default([]),
});

export const updateProductSchema = createProductSchema.partial();

/* -------------------------------------------------------------------------- */
/*                                Collections                                 */
/* -------------------------------------------------------------------------- */

export const createCollectionSchema = z.object({
  name: z.string().trim().min(2, "Le nom est requis.").max(140),
  slug: z.string().trim().regex(slugRegex, "Slug invalide.").max(140).optional(),
  season: z.string().trim().max(100).optional(),
  description: z.string().trim().max(2000).optional(),
  heroImageUrl: optionalUrlSchema,
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(500).default(0),
  productIds: z.array(z.string().trim().min(1).max(100)).optional(),
});

export const updateCollectionSchema = createCollectionSchema.partial();

/* -------------------------------------------------------------------------- */
/*                                 Commandes                                  */
/* -------------------------------------------------------------------------- */

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, "Le nom complet est requis.").max(140),
  customerEmail: z.string().trim().email("Adresse e-mail invalide.").max(254),
  customerPhone: z
    .string()
    .trim()
    .min(6, "Numéro de téléphone invalide.")
    .max(40),
  shippingAddress: z.string().trim().min(4, "L'adresse de livraison est requise.").max(300),
  city: z.string().trim().min(2, "La ville est requise.").max(100),
  country: z.string().trim().min(2, "Le pays est requis.").max(100),
  notes: z.string().trim().max(1000).optional(),
  paymentMethod: paymentMethodSchema.default("whatsapp"),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1, "Produit manquant.").max(100),
        variantId: z.string().trim().min(1, "Variante manquante.").max(100),
        quantity: z.number().int().positive("La quantité doit être supérieure à 0.").max(99),
      }),
    )
    .min(1, "Le panier doit contenir au moins un article.")
    .max(50),
});

export const updateOrderStatusSchema = z.object({
  status: orderStatusSchema.optional(),
  paymentStatus: paymentStatusSchema.optional(),
  notes: z.string().trim().max(1000).optional(),
}).refine(
  (data) => data.status !== undefined || data.paymentStatus !== undefined || data.notes !== undefined,
  { message: "Au moins un champ de mise à jour est requis." },
);

/* -------------------------------------------------------------------------- */
/*                                Rendez-vous                                 */
/* -------------------------------------------------------------------------- */

export const createAppointmentSchema = z.object({
  customerName: z.string().trim().min(2, "Le nom complet est requis.").max(140),
  customerEmail: z.string().trim().email("Adresse e-mail invalide.").max(254),
  customerPhone: z.string().trim().min(6, "Numéro de téléphone invalide.").max(40),
  preferredDate: z
    .string()
    .trim()
    .regex(isoDateRegex, "Date invalide (format attendu : AAAA-MM-JJ)."),
  preferredSlot: z.string().trim().min(3, "Créneau requis.").max(32),
  serviceType: appointmentServiceTypeSchema,
  productIds: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const updateAppointmentStatusSchema = z.object({
  status: appointmentStatusSchema.optional(),
  adminNotes: z.string().trim().max(1000).optional(),
  preferredDate: z.string().trim().regex(isoDateRegex).optional(),
  preferredSlot: z.string().trim().min(3).max(32).optional(),
}).refine(
  (data) =>
    data.status !== undefined ||
    data.adminNotes !== undefined ||
    data.preferredDate !== undefined ||
    data.preferredSlot !== undefined,
  { message: "Au moins un champ de mise à jour est requis." },
);

/* -------------------------------------------------------------------------- */
/*                                  Contact                                   */
/* -------------------------------------------------------------------------- */

export const createContactMessageSchema = z.object({
  name: z.string().trim().min(2, "Votre nom est requis.").max(140),
  email: z.string().trim().email("Adresse e-mail invalide.").max(254),
  phone: z.string().trim().max(40).optional(),
  subject: z.string().trim().min(2, "Le sujet est requis.").max(180),
  message: z
    .string()
    .trim()
    .min(10, "Votre message doit contenir au moins 10 caractères.")
    .max(3000),
});

/* -------------------------------------------------------------------------- */
/*                            Paramètres Boutique                             */
/* -------------------------------------------------------------------------- */

export const storeSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(240),
  logoUrl: optionalUrlSchema.transform((v) => v ?? ""),
  whatsappNumber: z.string().trim().max(40),
  email: z.string().trim().email("Adresse e-mail invalide.").max(254),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(240),
  city: z.string().trim().max(100),
  country: z.string().trim().max(100),
  openingHours: z.array(
    z.object({
      days: z.string().trim().min(1).max(80),
      hours: z.string().trim().min(1).max(80),
    }),
  ).max(10),
  socials: z.object({
    instagram: optionalUrlSchema,
    tiktok: optionalUrlSchema,
    pinterest: optionalUrlSchema,
    facebook: optionalUrlSchema,
    x: optionalUrlSchema,
    linkedin: optionalUrlSchema,
    youtube: optionalUrlSchema,
  }),
  heroTitle: z.string().trim().min(1).max(160),
  heroSubtitle: z.string().trim().max(320),
  heroImageUrl: optionalUrlSchema.transform((v) => v ?? ""),
  mapsEmbedUrl: optionalUrlSchema.transform((v) => v ?? ""),
  currency: currencyCodeSchema,
  currencySymbol: z.string().trim().min(1).max(10),
  demoModeBanner: z.boolean(),
});

export const updateStoreSettingsSchema = storeSettingsSchema.partial();

/* -------------------------------------------------------------------------- */
/*                         Auth Admin & Upload Metadata                       */
/* -------------------------------------------------------------------------- */

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Adresse e-mail invalide.").max(254),
  password: z.string().min(1, "Le mot de passe est requis.").max(256),
});

export const uploadMetaSchema = z.object({
  bucket: z.enum(ALLOWED_STORAGE_BUCKETS).optional(),
  folder: z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-zA-Z0-9/_-]*$/, "Nom de dossier invalide.")
    .optional(),
});

/* -------------------------------------------------------------------------- */
/*                         Helper formatage erreurs Zod                       */
/* -------------------------------------------------------------------------- */

export function formatZodErrors(error: z.ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    if (!details[key]) {
      details[key] = [];
    }
    details[key].push(issue.message);
  }
  return details;
}
