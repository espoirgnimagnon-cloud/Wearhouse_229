/**
 * Types stricts partagés de l'écosystème WEARHOUSE_229.
 * Contrat central entre le frontend, le moteur 3D, les repositories (Supabase / démo)
 * et les routes API Next.js App Router.
 */

/* -------------------------------------------------------------------------- */
/*                                 Primitives                                 */
/* -------------------------------------------------------------------------- */

export type CurrencyCode = "EUR" | "XOF";

export type FabricType =
  | "cotton"
  | "denim"
  | "leather"
  | "wool"
  | "polyester"
  | "linen"
  | "silk"
  | "cashmere";

export type GarmentSilhouette =
  | "coat"
  | "denim_jacket"
  | "leather_jacket"
  | "shirt"
  | "sweater"
  | "trousers"
  | "tshirt"
  | "dress";

export type GarmentFit = "slim" | "tailored" | "regular" | "relaxed" | "oversized";

export type ProductBadge =
  | "nouveau"
  | "edition_limitee"
  | "icone"
  | "precommande"
  | "sur_mesure";

export type OrderStatus =
  | "pending"
  | "whatsapp_sent"
  | "confirmed"
  | "preparing"
  | "shipped"
  | "completed"
  | "cancelled";

export type AppointmentStatus =
  | "pending"
  | "approved"
  | "declined"
  | "completed"
  | "cancelled";

export type AppointmentServiceType =
  | "essayage_prive"
  | "conseil_style"
  | "prise_de_mesures"
  | "retouches"
  | "collection_privee";

export type PaymentMethod =
  | "whatsapp"
  | "cash_on_delivery"
  | "mobile_money"
  | "card"
  | "bank_transfer";

export type PaymentStatus =
  | "unpaid"
  | "pending"
  | "paid"
  | "refunded"
  | "failed";

export type AdminRole = "owner" | "admin" | "editor";

export type DataSourceKind = "supabase" | "demo";

/* -------------------------------------------------------------------------- */
/*                           Catalogue & Produits                             */
/* -------------------------------------------------------------------------- */

export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Collection {
  id: string;
  slug: string;
  name: string;
  season?: string;
  description?: string;
  heroImageUrl?: string;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  alt: string;
  colorId?: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface Product3DModel {
  id: string;
  productId: string;
  glbUrl: string;
  format: "glb" | "gltf";
  isProceduralDemo: boolean;
  label: string;
  fabricType: FabricType;
  defaultColorHex: string;
  scale?: number;
  yOffset?: number;
  cameraTarget?: [number, number, number];
  cameraDistance?: number;
  /** Texture RGBA détourée de la vraie photo produit (mapping 3D photo-réaliste). */
  frontCutoutUrl?: string;
  /** Texture dos assortie au vrai vêtement (couleur + manches raglan/ringer). */
  backTextureUrl?: string;
  /** Ratio largeur / hauteur exact de la photo détourée. */
  aspect?: number;
  /** Type de pièce pour le profil de volume et la physique souple. */
  garmentKind?: "tee" | "pants" | "jacket" | "coat" | "shirt" | "sweater" | "dress";
  /** Style de coupe dos (ringer, raglan, vneck, baggy...). */
  garmentStyle?: string;
}

export interface ProductColor {
  id: string;
  name: string;
  slug: string;
  hex: string;
  fabricOverride?: FabricType;
  imageUrl?: string;
  isDefault?: boolean;
}

export interface ProductSize {
  id: string;
  code: string;
  label: string;
  measurements?: {
    chestCm?: number;
    waistCm?: number;
    hipCm?: number;
    lengthCm?: number;
    shoulderCm?: number;
  };
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  colorId: string;
  sizeId: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  isAvailable: boolean;
  imageUrl?: string;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  currency: CurrencyCode;
  categoryId: string;
  categorySlug: string;
  collectionIds: string[];
  fabricType: FabricType;
  composition: string;
  careInstructions: string[];
  origin: string;
  fit: GarmentFit;
  silhouette: GarmentSilhouette;
  badge?: ProductBadge;
  isFeatured: boolean;
  isNew: boolean;
  isActive: boolean;
  images: ProductImage[];
  model3d?: Product3DModel;
  colors: ProductColor[];
  sizes: ProductSize[];
  variants: ProductVariant[];
  totalStock: number;
  createdAt: string;
  updatedAt: string;
}

export type ProductSortOption =
  | "featured"
  | "newest"
  | "price_asc"
  | "price_desc"
  | "name_asc";

export interface ProductFilters {
  query?: string;
  categorySlug?: string;
  collectionId?: string;
  fabricType?: FabricType;
  silhouette?: GarmentSilhouette;
  colorSlug?: string;
  sizeCode?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  has3DModelOnly?: boolean;
  featuredOnly?: boolean;
  newOnly?: boolean;
  includeInactive?: boolean;
  sort?: ProductSortOption;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/* -------------------------------------------------------------------------- */
/*                            Panier & Favoris                                */
/* -------------------------------------------------------------------------- */

export interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  slug: string;
  sku: string;
  name: string;
  price: number;
  currency: CurrencyCode;
  quantity: number;
  colorId: string;
  colorName: string;
  colorHex: string;
  sizeId: string;
  sizeCode: string;
  imageUrl: string;
  fabricType: FabricType;
  maxStock: number;
}

export interface WishlistItem {
  productId: string;
  slug: string;
  name: string;
  price: number;
  currency: CurrencyCode;
  imageUrl: string;
  addedAt: string;
}

/* -------------------------------------------------------------------------- */
/*                          Commandes & Paiements                             */
/* -------------------------------------------------------------------------- */

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId: string;
  sku: string;
  productName: string;
  colorName: string;
  colorHex: string;
  sizeCode: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl?: string;
}

export interface Order {
  id: string;
  reference: string;
  status: OrderStatus;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  country: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  currency: CurrencyCode;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  total: number;
  items: OrderItem[];
  whatsappUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  country: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  items: Array<{
    productId: string;
    variantId: string;
    quantity: number;
  }>;
}

/* -------------------------------------------------------------------------- */
/*                        Rendez-vous & Contacts                              */
/* -------------------------------------------------------------------------- */

export interface Appointment {
  id: string;
  reference: string;
  status: AppointmentStatus;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  preferredDate: string;
  preferredSlot: string;
  serviceType: AppointmentServiceType;
  productIds?: string[];
  notes?: string;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAppointmentInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  preferredDate: string;
  preferredSlot: string;
  serviceType: AppointmentServiceType;
  productIds?: string[];
  notes?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  isRead: boolean;
  isArchived: boolean;
  createdAt: string;
  repliedAt?: string;
}

export interface CreateContactMessageInput {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

/* -------------------------------------------------------------------------- */
/*                         Paramètres Boutique                                */
/* -------------------------------------------------------------------------- */

export interface StoreSocials {
  instagram?: string;
  tiktok?: string;
  pinterest?: string;
  facebook?: string;
  x?: string;
  linkedin?: string;
  youtube?: string;
}

export interface StoreOpeningHour {
  days: string;
  hours: string;
}

export interface StoreSettings {
  name: string;
  tagline: string;
  logoUrl: string;
  whatsappNumber: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  openingHours: StoreOpeningHour[];
  socials: StoreSocials;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  mapsEmbedUrl: string;
  currency: CurrencyCode;
  currencySymbol: string;
  demoModeBanner: boolean;
}

/* -------------------------------------------------------------------------- */
/*                      Administration & API Contracts                        */
/* -------------------------------------------------------------------------- */

export interface AdminSession {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  authMode: DataSourceKind;
  expiresAt: string;
  createdAt: string;
}

export interface DataSourceInfo {
  source: DataSourceKind;
  warning?: string;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}

export interface ApiSuccessResponse<T> {
  ok: true;
  data: T;
  meta?: DataSourceInfo & {
    count?: number;
    page?: number;
    pageSize?: number;
    totalPages?: number;
  };
}

export interface ApiErrorResponse {
  ok: false;
  error: ApiErrorPayload;
  meta?: DataSourceInfo;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
