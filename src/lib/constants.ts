/**
 * Constantes globales Wearhouse_229.
 * Centralise la configuration métier, les labels français, les routes,
 * les formats de devise (100 % FCFA / XOF) et les limites de téléversement.
 */

import type {
  AppointmentServiceType,
  AppointmentStatus,
  Category,
  CurrencyCode,
  FabricType,
  GarmentFit,
  GarmentSilhouette,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductBadge,
  ProductSize,
} from "@/types";

/* -------------------------------------------------------------------------- */
/*                              Identité & Routes                             */
/* -------------------------------------------------------------------------- */

export const BRAND_NAME = "Wearhouse_229" as const;
export const BRAND_TAGLINE = "Vintage Sportswear & Streetwear · Cotonou" as const;
export const WHATSAPP_OWNER_PHONE = "22999999101" as const;

export const ROUTES = {
  home: "/",
  catalogue: "/boutique",
  boutique: "/boutique",
  productDetail: (slug: string) => `/produits/${encodeURIComponent(slug)}`,
  collections: "/collections",
  collectionDetail: (slug: string) => `/collections/${encodeURIComponent(slug)}`,
  visualisation: "/visualisation",
  atelier3D: "/visualisation",
  appointments: "/contact#rendez-vous",
  about: "/contact#atelier",
  contact: "/contact",
  cart: "/panier",
  checkout: "/panier",
  wishlist: "/favoris",
  legal: "/contact#informations",
  privacy: "/contact#informations",
  terms: "/contact#informations",
  admin: {
    login: "/admin",
    dashboard: "/admin",
    products: "/admin?tab=produits",
    productNew: "/admin?tab=produits&new=1",
    productEdit: (id: string) => `/admin?tab=produits&edit=${encodeURIComponent(id)}`,
    orders: "/admin?tab=commandes",
    appointments: "/admin?tab=rendez-vous",
    messages: "/admin?tab=messages",
    settings: "/admin?tab=parametres",
  },
} as const;

export const API_ROUTES = {
  products: "/api/products",
  productById: (id: string) => `/api/products/${encodeURIComponent(id)}`,
  categories: "/api/categories",
  collections: "/api/collections",
  collectionById: (id: string) => `/api/collections/${encodeURIComponent(id)}`,
  orders: "/api/orders",
  orderById: (id: string) => `/api/orders/${encodeURIComponent(id)}`,
  appointments: "/api/appointments",
  appointmentById: (id: string) => `/api/appointments/${encodeURIComponent(id)}`,
  contact: "/api/contact",
  settings: "/api/settings",
  upload: "/api/upload",
  auth: {
    login: "/api/auth/login",
    logout: "/api/auth/logout",
    session: "/api/auth/session",
  },
} as const;

/* -------------------------------------------------------------------------- */
/*                                 Devises                                    */
/* -------------------------------------------------------------------------- */

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  label: string;
  locale: string;
  decimals: number;
  /** Taux indicatif par rapport à l'EUR (parité fixe CFA). */
  rateFromEur: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  EUR: {
    code: "EUR",
    symbol: "€",
    label: "Euro (EUR)",
    locale: "fr-FR",
    decimals: 2,
    rateFromEur: 1,
  },
  XOF: {
    code: "XOF",
    symbol: "FCFA",
    label: "Franc CFA (XOF)",
    locale: "fr-FR",
    decimals: 0,
    rateFromEur: 655.957,
  },
} as const;

export const DEFAULT_CURRENCY: CurrencyCode = "XOF";
export const FREE_SHIPPING_THRESHOLD_EUR = 0;
export const DEFAULT_SHIPPING_FEE_EUR = 0;

/* -------------------------------------------------------------------------- */
/*                          Catégories & Tailles                              */
/* -------------------------------------------------------------------------- */

export const DEFAULT_CATEGORIES: readonly Omit<
  Category,
  "productCount" | "createdAt" | "updatedAt"
>[] = [
  {
    id: "cat-t-shirts",
    slug: "t-shirts",
    name: "T-shirts Vintage & Sport",
    description:
      "T-shirts ringer, raglan et col V inspirés du sportswear américain vintage. Tous à 4 000 FCFA.",
    sortOrder: 1,
    isActive: true,
  },
  {
    id: "cat-pantalons",
    slug: "pantalons",
    name: "Pantalons Baggy",
    description:
      "Pantalons coupes larges barrel en sergé denim épais. Tous à 7 000 FCFA.",
    sortOrder: 2,
    isActive: true,
  },
] as const;

export const STANDARD_SIZES: readonly ProductSize[] = [
  { id: "size-l", code: "L", label: "Large", sortOrder: 1 },
  { id: "size-xl", code: "XL", label: "Extra Large", sortOrder: 2 },
  { id: "size-2xl", code: "2XL", label: "Double Extra Large", sortOrder: 3 },
  { id: "size-34", code: "34", label: "34", sortOrder: 4 },
  { id: "size-36", code: "36", label: "36", sortOrder: 5 },
  { id: "size-38", code: "38", label: "38", sortOrder: 6 },
  { id: "size-40", code: "40", label: "40", sortOrder: 7 },
] as const;

/* -------------------------------------------------------------------------- */
/*                       Labels Français (Tissus / Coupes)                    */
/* -------------------------------------------------------------------------- */

export const FABRIC_LABELS: Record<FabricType, string> = {
  cotton: "Coton",
  denim: "Denim",
  leather: "Cuir",
  wool: "Laine",
  polyester: "Polyester technique",
  linen: "Lin",
  silk: "Soie",
  cashmere: "Cachemire",
};

export const FABRIC_DESCRIPTIONS: Record<FabricType, string> = {
  cotton: "Coton peigné à longues fibres, toucher mat et respirant.",
  denim: "Toile serge selvedge dense, patine authentique à l'usage.",
  leather: "Cuir d'agneau ou de veau pleine fleur, tannage végétal souple.",
  wool: "Drap de laine vierge peignée, tombé net et isolation naturelle.",
  polyester: "Armure technique froissure-résistante à éclat satiné maîtrisé.",
  linen: "Lin européen lavé, trame irrégulière fraîche et lumineuse.",
  silk: "Twill et crêpe de soie naturelle au drapé fluide.",
  cashmere: "Maille de cachemire double fil, chaleur aérienne incomparable.",
};

export const SILHOUETTE_LABELS: Record<GarmentSilhouette, string> = {
  coat: "Manteau",
  denim_jacket: "Veste en denim",
  leather_jacket: "Blouson en cuir",
  shirt: "Chemise",
  sweater: "Pull / Maille",
  trousers: "Pantalon",
  tshirt: "T-shirt",
  dress: "Robe",
};

export const FIT_LABELS: Record<GarmentFit, string> = {
  slim: "Ajustée",
  tailored: "Tailleur",
  regular: "Droite",
  relaxed: "Décontractée",
  oversized: "Oversize",
};

export const BADGE_LABELS: Record<ProductBadge, string> = {
  nouveau: "Nouveau",
  edition_limitee: "Édition limitée",
  icone: "Icône",
  precommande: "Précommande",
  sur_mesure: "Sur mesure",
};

/* -------------------------------------------------------------------------- */
/*                       Labels Français (Statuts)                            */
/* -------------------------------------------------------------------------- */

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "En attente",
  whatsapp_sent: "Envoyée sur WhatsApp",
  confirmed: "Confirmée",
  preparing: "En préparation",
  shipped: "Expédiée",
  completed: "Livrée",
  cancelled: "Annulée",
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: "bg-amber-500/15 text-amber-800 border-amber-500/30",
  whatsapp_sent: "bg-emerald-500/15 text-emerald-800 border-emerald-500/30",
  confirmed: "bg-sky-500/15 text-sky-800 border-sky-500/30",
  preparing: "bg-indigo-500/15 text-indigo-800 border-indigo-500/30",
  shipped: "bg-violet-500/15 text-violet-800 border-violet-500/30",
  completed: "bg-stone-800 text-stone-50 border-stone-800",
  cancelled: "bg-rose-500/15 text-rose-800 border-rose-500/30",
};

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: "En attente",
  approved: "Approuvé",
  declined: "Refusé",
  completed: "Honoré",
  cancelled: "Annulé",
};

export const APPOINTMENT_STATUS_COLORS: Record<AppointmentStatus, string> = {
  pending: "bg-amber-500/15 text-amber-800 border-amber-500/30",
  approved: "bg-emerald-500/15 text-emerald-800 border-emerald-500/30",
  declined: "bg-rose-500/15 text-rose-800 border-rose-500/30",
  completed: "bg-stone-800 text-stone-50 border-stone-800",
  cancelled: "bg-stone-200 text-stone-600 border-stone-300",
};

export const APPOINTMENT_SERVICE_LABELS: Record<AppointmentServiceType, string> = {
  essayage_prive: "Essayage privé",
  conseil_style: "Conseil en style",
  prise_de_mesures: "Prise de mesures",
  retouches: "Retouches atelier",
  collection_privee: "Présentation collection privée",
};

export const APPOINTMENT_SLOTS = [
  "10:00",
  "11:30",
  "14:00",
  "15:30",
  "17:00",
  "18:30",
] as const;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  whatsapp: "Commande sur WhatsApp",
  cash_on_delivery: "Paiement à la livraison (Cotonou)",
  mobile_money: "Mobile Money (MTN / Moov)",
  card: "Carte bancaire",
  bank_transfer: "Virement bancaire",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Non payée",
  pending: "En attente",
  paid: "Payée",
  refunded: "Remboursée",
  failed: "Échec",
};

/* -------------------------------------------------------------------------- */
/*                       Limites Upload & Pagination                          */
/* -------------------------------------------------------------------------- */

export const UPLOAD_LIMITS = {
  image: {
    maxBytes: 8 * 1024 * 1024, // 8 Mo
    acceptedMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ] as const,
    acceptedExtensions: [".jpg", ".jpeg", ".png", ".webp", ".avif"] as const,
  },
  model3d: {
    maxBytes: 30 * 1024 * 1024, // 30 Mo
    acceptedMimeTypes: [
      "model/gltf-binary",
      "model/gltf+json",
      "application/octet-stream",
    ] as const,
    acceptedExtensions: [".glb", ".gltf"] as const,
  },
} as const;

export const PAGINATION = {
  defaultPageSize: 12,
  maxPageSize: 48,
  adminPageSize: 20,
} as const;

export const STORAGE_KEYS = {
  cart: "wearhouse229:cart:v1",
  wishlist: "wearhouse229:wishlist:v1",
  currency: "wearhouse229:currency:v1",
  recentProducts: "wearhouse229:recent:v1",
} as const;

export const STORAGE_BUCKETS = {
  productImages: "product-images",
  productModels: "product-models",
  brandAssets: "brand-assets",
} as const;
