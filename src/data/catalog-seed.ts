/**
 * Catalogue officiel Wearhouse_229 — Cotonou, Bénin.
 * 9 pièces réelles photographiées, détourées et mappées en 3D souple.
 * Tous les tarifs sont exprimés directement en Franc CFA (XOF).
 */

import type {
  Category,
  Collection,
  FabricType,
  GarmentFit,
  GarmentSilhouette,
  Product,
  Product3DModel,
  ProductBadge,
  ProductColor,
  ProductImage,
  ProductSize,
  ProductVariant,
  StoreSettings,
} from "@/types";

/* -------------------------------------------------------------------------- */
/*                            Paramètres Boutique                             */
/* -------------------------------------------------------------------------- */

export const SEED_SETTINGS: StoreSettings = {
  name: "Wearhouse_229",
  tagline: "T-shirts Vintage & Baggy · Cotonou, Bénin",
  logoUrl: "",
  whatsappNumber: "22999999101",
  email: "contact@wearhouse229.example",
  phone: "+229 99 99 91 01",
  address: "Cotonou — Livraison rapide partout au Bénin",
  city: "Cotonou",
  country: "Bénin",
  openingHours: [
    { days: "Lundi – Samedi", hours: "09:00 – 20:00" },
    { days: "Dimanche", hours: "12:00 – 18:00 (sur WhatsApp)" },
  ],
  socials: {
    instagram: "https://instagram.com/wearhouse_229",
    tiktok: "https://tiktok.com/@wearhouse_229",
  },
  heroTitle: "Wearhouse_229",
  heroSubtitle:
    "T-shirts vintage & sport à 4 000 FCFA, pantalons baggy à 7 000 FCFA. Regardez chaque pièce en 3D souple et commandez directement sur WhatsApp.",
  heroImageUrl: "/images/wearhouse/fighting-68-bears-navy.jpg",
  mapsEmbedUrl: "",
  currency: "XOF",
  currencySymbol: "FCFA",
  demoModeBanner: false,
};

/* -------------------------------------------------------------------------- */
/*                                 Catégories                                 */
/* -------------------------------------------------------------------------- */

const SEED_TIMESTAMP = "2026-12-25T07:00:00.000Z";

export const SEED_CATEGORIES: Category[] = [
  {
    id: "cat-t-shirts",
    slug: "t-shirts",
    name: "T-shirts Vintage & Sport",
    description:
      "T-shirts ringer, raglan et col V inspirés du sportswear américain vintage. Tous au tarif unique de 4 000 FCFA.",
    imageUrl: "/images/wearhouse/cutout-tshirt-hudson-valley-bleu.png",
    sortOrder: 1,
    isActive: true,
    productCount: 8,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: "cat-pantalons",
    slug: "pantalons",
    name: "Pantalons Baggy",
    description:
      "Coupe large barrel en sergé denim lourd camel tabac. Tarif unique de 7 000 FCFA.",
    imageUrl: "/images/wearhouse/cutout-pantalon-baggy-barrel-camel.png",
    sortOrder: 2,
    isActive: true,
    productCount: 1,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];

/* -------------------------------------------------------------------------- */
/*                                Collections                                 */
/* -------------------------------------------------------------------------- */

export const SEED_COLLECTIONS: Collection[] = [
  {
    id: "col-vintage-athletic",
    slug: "vintage-athletic",
    name: "Vintage Athletic & Collegiate",
    season: "Cotonou · Drop Permanent",
    description:
      "Collets contrastés ringer, imprimés campus américains et coton épais au tombé souple. Chaque pièce est proposée à 4 000 FCFA.",
    heroImageUrl: "/images/wearhouse/hudson-valley-blue.jpg",
    isFeatured: true,
    isActive: true,
    sortOrder: 1,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: "col-raglan-duo",
    slug: "raglan-duo",
    name: "Raglan & Street Cuts",
    season: "Sélection Streetwear",
    description:
      "Manches raglan bicolores et coupes col V sportives inspirées des maillots rétro de baseball et de football américain.",
    heroImageUrl: "/images/wearhouse/fighting-68-bears-navy.jpg",
    isFeatured: true,
    isActive: true,
    sortOrder: 2,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
  {
    id: "col-baggy-denim",
    slug: "baggy-denim",
    name: "Baggy Denim & Essentials",
    season: "Coupe Large",
    description:
      "Pantalon barrel camel ample en denim épais conçu pour équilibrer nos t-shirts ringer et raglan au quotidien.",
    heroImageUrl: "/images/wearhouse/baggy-barrel-camel.jpg",
    isFeatured: true,
    isActive: true,
    sortOrder: 3,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  },
];

/* -------------------------------------------------------------------------- */
/*                         Helpers de construction                            */
/* -------------------------------------------------------------------------- */

const REAL_MODEL_LABEL = "Vraie photo mappée en 3D souple";

const TEE_CARE: string[] = [
  "Lavage à 30 °C sur l'envers pour préserver les imprimés et les liserés contrastés.",
  "Éviter le sèche-linge pour garder la tenue du col rond ou raglan.",
  "Repasser sur l'envers à température modérée sans passer directement sur le flocage.",
];

const BAGGY_CARE: string[] = [
  "Laver sur l'envers à 30 °C avec des couleurs similaires.",
  "Sécher à l'air libre sur cintre pour conserver le volume barrel.",
  "Espacer les lavages pour préserver la teinte camel tabac et la patine du sergé.",
];

function buildTeeSizes(): ProductSize[] {
  return [
    { id: "size-s", code: "S", label: "Small", measurements: { chestCm: 100, shoulderCm: 45, lengthCm: 68 }, sortOrder: 1 },
    { id: "size-m", code: "M", label: "Medium", measurements: { chestCm: 106, shoulderCm: 47, lengthCm: 70 }, sortOrder: 2 },
    { id: "size-l", code: "L", label: "Large", measurements: { chestCm: 112, shoulderCm: 49, lengthCm: 72 }, sortOrder: 3 },
    { id: "size-xl", code: "XL", label: "Extra Large", measurements: { chestCm: 118, shoulderCm: 51, lengthCm: 74 }, sortOrder: 4 },
    { id: "size-xxl", code: "XXL", label: "Double Extra Large", measurements: { chestCm: 124, shoulderCm: 53, lengthCm: 76 }, sortOrder: 5 },
  ];
}

function buildPantsSizes(): ProductSize[] {
  return [
    { id: "size-38", code: "38", label: "38 (S)", measurements: { waistCm: 76, hipCm: 106, lengthCm: 104 }, sortOrder: 1 },
    { id: "size-40", code: "40", label: "40 (M)", measurements: { waistCm: 80, hipCm: 110, lengthCm: 106 }, sortOrder: 2 },
    { id: "size-42", code: "42", label: "42 (L)", measurements: { waistCm: 84, hipCm: 114, lengthCm: 107 }, sortOrder: 3 },
    { id: "size-44", code: "44", label: "44 (XL)", measurements: { waistCm: 88, hipCm: 118, lengthCm: 108 }, sortOrder: 4 },
    { id: "size-46", code: "46", label: "46 (XXL)", measurements: { waistCm: 92, hipCm: 122, lengthCm: 109 }, sortOrder: 5 },
  ];
}

interface WearhouseSpec {
  id: string;
  sku: string;
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  price: number;
  categorySlug: "t-shirts" | "pantalons";
  collectionIds: string[];
  fabricType: FabricType;
  composition: string;
  origin: string;
  fit: GarmentFit;
  silhouette: GarmentSilhouette;
  badge?: ProductBadge;
  isFeatured: boolean;
  isNew: boolean;
  originalUrl: string;
  cutoutUrl: string;
  backUrl: string;
  aspect: number;
  garmentKind: "tee" | "pants";
  garmentStyle: "ringer" | "raglan" | "vneck" | "baggy";
  colorName: string;
  colorSlug: string;
  colorHex: string;
  colorCode: string;
  stocks: number[];
  createdAt: string;
}

function buildWearhouseProduct(spec: WearhouseSpec): Product {
  const isPants = spec.garmentKind === "pants";
  const sizes = isPants ? buildPantsSizes() : buildTeeSizes();
  const colorId = `${spec.id}-col-${spec.colorSlug}`;

  const colors: ProductColor[] = [
    {
      id: colorId,
      name: spec.colorName,
      slug: spec.colorSlug,
      hex: spec.colorHex,
      imageUrl: spec.cutoutUrl,
      isDefault: true,
    },
  ];

  const images: ProductImage[] = [
    {
      id: `${spec.id}-img-1`,
      productId: spec.id,
      url: spec.cutoutUrl,
      alt: `${spec.name} — silhouette détourée`,
      colorId,
      isPrimary: true,
      sortOrder: 1,
    },
    {
      id: `${spec.id}-img-2`,
      productId: spec.id,
      url: spec.originalUrl,
      alt: `${spec.name} — photo originale à plat`,
      colorId,
      isPrimary: false,
      sortOrder: 2,
    },
  ];

  const variants: ProductVariant[] = sizes.map((size, idx) => {
    const stock = spec.stocks[idx] ?? 2;
    return {
      id: `${spec.id}-${spec.colorSlug}-${size.code.toLowerCase()}`,
      productId: spec.id,
      sku: `${spec.sku}-${spec.colorCode}-${size.code}`,
      colorId,
      sizeId: size.id,
      price: spec.price,
      stock,
      isAvailable: stock > 0,
      imageUrl: spec.cutoutUrl,
    };
  });

  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);

  const model3d: Product3DModel = {
    id: `${spec.id}-model-3d`,
    productId: spec.id,
    glbUrl: isPants ? "/models/pantalon-laine.glb" : "/models/tshirt-coton.glb",
    format: "glb",
    isProceduralDemo: false,
    label: REAL_MODEL_LABEL,
    fabricType: spec.fabricType,
    defaultColorHex: spec.colorHex,
    scale: 1,
    yOffset: 0,
    cameraTarget: isPants ? [0, 0.55, 0] : [0, 0.92, 0],
    cameraDistance: isPants ? 2.7 : 2.35,
    frontCutoutUrl: spec.cutoutUrl,
    backTextureUrl: spec.backUrl,
    aspect: spec.aspect,
    garmentKind: spec.garmentKind,
    garmentStyle: spec.garmentStyle,
  };

  return {
    id: spec.id,
    slug: spec.slug,
    sku: spec.sku,
    name: spec.name,
    shortDescription: spec.shortDescription,
    description: spec.description,
    price: spec.price,
    currency: "XOF",
    categoryId: `cat-${spec.categorySlug}`,
    categorySlug: spec.categorySlug,
    collectionIds: spec.collectionIds,
    fabricType: spec.fabricType,
    composition: spec.composition,
    careInstructions: isPants ? BAGGY_CARE : TEE_CARE,
    origin: spec.origin,
    fit: spec.fit,
    silhouette: spec.silhouette,
    badge: spec.badge,
    isFeatured: spec.isFeatured,
    isNew: spec.isNew,
    isActive: true,
    images,
    model3d,
    colors,
    sizes,
    variants,
    totalStock,
    createdAt: spec.createdAt,
    updatedAt: SEED_TIMESTAMP,
  };
}

/* -------------------------------------------------------------------------- */
/*                     Les 9 vrais habits Wearhouse_229                       */
/* -------------------------------------------------------------------------- */

const WEARHOUSE_SPECS: WearhouseSpec[] = [
  {
    id: "wh-001",
    sku: "WH-001",
    slug: "tshirt-old-navy-gris",
    name: "T-shirt Ringer OLD NAVY Gris Chiné",
    shortDescription:
      "T-shirt ringer gris chiné à liserés noirs et imprimé rétro OLD NAVY sur la poitrine.",
    description:
      "Coupe droite inspirée des campus américains des années 90, ce t-shirt ringer gris anthracite se distingue par son col rond et ses bas de manches contrastés en noir. Jersey de coton doux et respirant, parfait sous un baggy camel ou un jean large.",
    price: 4000,
    categorySlug: "t-shirts",
    collectionIds: ["col-vintage-athletic"],
    fabricType: "cotton",
    composition: "100 % coton jersey chiné",
    origin: "Sélection Wearhouse_229 — Cotonou, Bénin",
    fit: "relaxed",
    silhouette: "tshirt",
    badge: "icone",
    isFeatured: true,
    isNew: false,
    originalUrl: "/images/wearhouse/old-navy-grey.jpg",
    cutoutUrl: "/images/wearhouse/cutout-tshirt-old-navy-gris.png",
    backUrl: "/images/wearhouse/back-tshirt-old-navy-gris.png",
    aspect: 1.021,
    garmentKind: "tee",
    garmentStyle: "ringer",
    colorName: "Gris chiné / Noir",
    colorSlug: "gris-chine-noir",
    colorHex: "#4E5054",
    colorCode: "GRN",
    stocks: [2, 3, 4, 3, 2],
    createdAt: "2026-12-20T09:00:00.000Z",
  },
  {
    id: "wh-002",
    sku: "WH-002",
    slug: "tshirt-florida-rockets-raglan",
    name: "T-shirt Raglan FLORIDA ROCKETS",
    shortDescription:
      "T-shirt manche raglan bicolore blanc et noir à imprimé athletic FLORIDA ROCKETS.",
    description:
      "Une coupe baseball intemporelle qui associe un buste blanc lumineux à des manches raglan noires contrastées. Son imprimé poitrine Florida Rockets apporte une vraie vibe streetwear américaine à porter dès le premier jour.",
    price: 4000,
    categorySlug: "t-shirts",
    collectionIds: ["col-raglan-duo", "col-vintage-athletic"],
    fabricType: "cotton",
    composition: "100 % coton jersey épais",
    origin: "Sélection Wearhouse_229 — Cotonou, Bénin",
    fit: "relaxed",
    silhouette: "tshirt",
    badge: "nouveau",
    isFeatured: true,
    isNew: true,
    originalUrl: "/images/wearhouse/florida-rockets-raglan.jpg",
    cutoutUrl: "/images/wearhouse/cutout-tshirt-florida-rockets-raglan.png",
    backUrl: "/images/wearhouse/back-tshirt-florida-rockets-raglan.png",
    aspect: 1.0962,
    garmentKind: "tee",
    garmentStyle: "raglan",
    colorName: "Blanc / Noir",
    colorSlug: "blanc-noir",
    colorHex: "#F4F5F7",
    colorCode: "BLN",
    stocks: [2, 4, 4, 3, 1],
    createdAt: "2026-12-21T09:00:00.000Z",
  },
  {
    id: "wh-003",
    sku: "WH-003",
    slug: "tshirt-hudson-valley-bleu",
    name: "T-shirt Ringer HUDSON VALLEY Bleu",
    shortDescription:
      "Ringer bleu royal avec bordures marine profonde et lettrage vintage HUDSON VALLEY.",
    description:
      "Teinte bleu royal franche rehaussée d'un col et de manches marine foncé. Le jersey dense tient bien la ligne aux épaules tout en restant confortable sous le climat de Cotonou.",
    price: 4000,
    categorySlug: "t-shirts",
    collectionIds: ["col-vintage-athletic"],
    fabricType: "cotton",
    composition: "100 % coton peigné",
    origin: "Sélection Wearhouse_229 — Cotonou, Bénin",
    fit: "regular",
    silhouette: "tshirt",
    badge: "icone",
    isFeatured: true,
    isNew: false,
    originalUrl: "/images/wearhouse/hudson-valley-blue.jpg",
    cutoutUrl: "/images/wearhouse/cutout-tshirt-hudson-valley-bleu.png",
    backUrl: "/images/wearhouse/back-tshirt-hudson-valley-bleu.png",
    aspect: 1.1074,
    garmentKind: "tee",
    garmentStyle: "ringer",
    colorName: "Bleu royal / Marine",
    colorSlug: "bleu-royal-marine",
    colorHex: "#27437B",
    colorCode: "BRM",
    stocks: [3, 4, 3, 2, 2],
    createdAt: "2026-12-21T11:00:00.000Z",
  },
  {
    id: "wh-004",
    sku: "WH-004",
    slug: "tshirt-metropolitan-29-bordeaux",
    name: "T-shirt Ringer METROPOLITAN 29 Bordeaux",
    shortDescription:
      "T-shirt ringer bordeaux profond à finitions noires et flocage sportif METROPOLITAN 29.",
    description:
      "Une nuance bordeaux dense très facile à associer avec du noir, du camel ou du denim brut. Liserés noirs contrastés au col et aux poignets pour une silhouette vintage nette.",
    price: 4000,
    categorySlug: "t-shirts",
    collectionIds: ["col-vintage-athletic"],
    fabricType: "cotton",
    composition: "100 % coton jersey",
    origin: "Sélection Wearhouse_229 — Cotonou, Bénin",
    fit: "relaxed",
    silhouette: "tshirt",
    isFeatured: true,
    isNew: true,
    originalUrl: "/images/wearhouse/metropolitan-29-burgundy.jpg",
    cutoutUrl: "/images/wearhouse/cutout-tshirt-metropolitan-29-bordeaux.png",
    backUrl: "/images/wearhouse/back-tshirt-metropolitan-29-bordeaux.png",
    aspect: 1.182,
    garmentKind: "tee",
    garmentStyle: "ringer",
    colorName: "Bordeaux / Noir",
    colorSlug: "bordeaux-noir",
    colorHex: "#6D262B",
    colorCode: "BDN",
    stocks: [2, 3, 4, 2, 1],
    createdAt: "2026-12-22T09:00:00.000Z",
  },
  {
    id: "wh-005",
    sku: "WH-005",
    slug: "tshirt-southside-destroyers-blanc",
    name: "T-shirt Ringer SOUTHSIDE DESTROYERS 62",
    shortDescription:
      "Ringer blanc cassé souligné de vert sapin avec blason universitaire SOUTHSIDE DESTROYERS 62.",
    description:
      "Look varsity rétro ultra-clean : buste blanc net, col et manches vert sapin profond, et lettrage athlétique contrasté. Une pièce forte qui se suffit à elle-même sur un pantalon large.",
    price: 4000,
    categorySlug: "t-shirts",
    collectionIds: ["col-vintage-athletic"],
    fabricType: "cotton",
    composition: "100 % coton jersey doux",
    origin: "Sélection Wearhouse_229 — Cotonou, Bénin",
    fit: "regular",
    silhouette: "tshirt",
    isFeatured: false,
    isNew: true,
    originalUrl: "/images/wearhouse/southside-destroyers-white.jpg",
    cutoutUrl: "/images/wearhouse/cutout-tshirt-southside-destroyers-blanc.png",
    backUrl: "/images/wearhouse/back-tshirt-southside-destroyers-blanc.png",
    aspect: 0.997,
    garmentKind: "tee",
    garmentStyle: "ringer",
    colorName: "Blanc / Vert sapin",
    colorSlug: "blanc-vert-sapin",
    colorHex: "#F5F6F4",
    colorCode: "BVS",
    stocks: [2, 3, 3, 2, 1],
    createdAt: "2026-12-22T14:00:00.000Z",
  },
  {
    id: "wh-006",
    sku: "WH-006",
    slug: "tshirt-rio-grande-olive",
    name: "T-shirt Ringer RIO GRANDE Rams 83",
    shortDescription:
      "T-shirt ringer vert olive militaire avec bordures noires et imprimé rétro RIO GRANDE Rams 83.",
    description:
      "Coloris olive profond hyper polyvalent rehaussé d'un imprimé Rams 83 esprit maillot universitaire américain. Coton agréable à porter seul ou superposé sous une surchemise.",
    price: 4000,
    categorySlug: "t-shirts",
    collectionIds: ["col-vintage-athletic"],
    fabricType: "cotton",
    composition: "100 % coton jersey",
    origin: "Sélection Wearhouse_229 — Cotonou, Bénin",
    fit: "relaxed",
    silhouette: "tshirt",
    isFeatured: true,
    isNew: false,
    originalUrl: "/images/wearhouse/rio-grande-olive.jpg",
    cutoutUrl: "/images/wearhouse/cutout-tshirt-rio-grande-olive.png",
    backUrl: "/images/wearhouse/back-tshirt-rio-grande-olive.png",
    aspect: 1.1524,
    garmentKind: "tee",
    garmentStyle: "ringer",
    colorName: "Vert olive / Noir",
    colorSlug: "vert-olive-noir",
    colorHex: "#49573D",
    colorCode: "OLN",
    stocks: [2, 4, 3, 2, 2],
    createdAt: "2026-12-23T09:00:00.000Z",
  },
  {
    id: "wh-007",
    sku: "WH-007",
    slug: "tshirt-midnight-jacks-blanc",
    name: "T-shirt Col V Vintage MIDNIGHT JACK'S",
    shortDescription:
      "T-shirt col V sportif blanc cassé à bandes noires aux manches et graphique MIDNIGHT JACK'S.",
    description:
      "Coupe sportive au col V travaillé et bandes athlétiques noires sur les épaules. Un esprit maillot rétro américain facile à matcher avec notre baggy barrel camel.",
    price: 4000,
    categorySlug: "t-shirts",
    collectionIds: ["col-vintage-athletic", "col-raglan-duo"],
    fabricType: "cotton",
    composition: "100 % coton jersey",
    origin: "Sélection Wearhouse_229 — Cotonou, Bénin",
    fit: "relaxed",
    silhouette: "tshirt",
    badge: "nouveau",
    isFeatured: false,
    isNew: true,
    originalUrl: "/images/wearhouse/midnight-jacks-white.jpg",
    cutoutUrl: "/images/wearhouse/cutout-tshirt-midnight-jacks-blanc.png",
    backUrl: "/images/wearhouse/back-tshirt-midnight-jacks-blanc.png",
    aspect: 1.1456,
    garmentKind: "tee",
    garmentStyle: "vneck",
    colorName: "Blanc / Bandes noires",
    colorSlug: "blanc-bandes-noires",
    colorHex: "#F4F5F6",
    colorCode: "BBN",
    stocks: [2, 3, 4, 3, 2],
    createdAt: "2026-12-23T15:00:00.000Z",
  },
  {
    id: "wh-008",
    sku: "WH-008",
    slug: "pantalon-baggy-barrel-camel",
    name: "Pantalon Baggy Barrel Camel",
    shortDescription:
      "Pantalon baggy coupe barrel ample en sergé denim lourd camel tabac, surpiqûres contrastées.",
    description:
      "La pièce forte du drop Wearhouse_229 : une coupe barrel ample qui marque légèrement la cheville pour un tombé street architectural. Toile denim épaisse camel tabac qui matche immédiatement avec tous les t-shirts ringer et raglan de la sélection.",
    price: 7000,
    categorySlug: "pantalons",
    collectionIds: ["col-baggy-denim"],
    fabricType: "denim",
    composition: "100 % coton sergé denim épais",
    origin: "Sélection Wearhouse_229 — Cotonou, Bénin",
    fit: "oversized",
    silhouette: "trousers",
    badge: "edition_limitee",
    isFeatured: true,
    isNew: true,
    originalUrl: "/images/wearhouse/baggy-barrel-camel.jpg",
    cutoutUrl: "/images/wearhouse/cutout-pantalon-baggy-barrel-camel.png",
    backUrl: "/images/wearhouse/back-pantalon-baggy-barrel-camel.png",
    aspect: 0.6375,
    garmentKind: "pants",
    garmentStyle: "baggy",
    colorName: "Camel tabac",
    colorSlug: "camel-tabac",
    colorHex: "#9F7249",
    colorCode: "CAM",
    stocks: [2, 3, 3, 2, 1],
    createdAt: "2026-12-24T10:00:00.000Z",
  },
  {
    id: "wh-009",
    sku: "WH-009",
    slug: "tshirt-fighting-bears-marine",
    name: "T-shirt Raglan FIGHTING 68 BEARS Marine",
    shortDescription:
      "T-shirt raglan bleu marine profond à manches écru et visuel rétro FIGHTING 68 BEARS.",
    description:
      "Pièce phare de la collection Raglan & Street Cuts : un buste marine profond contrasté par des manches écru naturelles et un imprimé collegiate audacieux. Un essentiel immédiat à 4 000 FCFA.",
    price: 4000,
    categorySlug: "t-shirts",
    collectionIds: ["col-raglan-duo", "col-vintage-athletic"],
    fabricType: "cotton",
    composition: "100 % coton jersey lourd",
    origin: "Sélection Wearhouse_229 — Cotonou, Bénin",
    fit: "relaxed",
    silhouette: "tshirt",
    badge: "icone",
    isFeatured: true,
    isNew: true,
    originalUrl: "/images/wearhouse/fighting-68-bears-navy.jpg",
    cutoutUrl: "/images/wearhouse/cutout-tshirt-fighting-bears-marine.png",
    backUrl: "/images/wearhouse/back-tshirt-fighting-bears-marine.png",
    aspect: 1.2559,
    garmentKind: "tee",
    garmentStyle: "raglan",
    colorName: "Marine / Écru",
    colorSlug: "marine-ecru",
    colorHex: "#1A233A",
    colorCode: "MRE",
    stocks: [3, 4, 4, 3, 2],
    createdAt: "2026-12-24T16:00:00.000Z",
  },
];

export const SEED_PRODUCTS: Product[] = WEARHOUSE_SPECS.map(buildWearhouseProduct);
