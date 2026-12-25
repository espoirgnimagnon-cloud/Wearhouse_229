import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  SEED_CATEGORIES,
  SEED_COLLECTIONS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from "@/data/catalog-seed";
import type {
  Appointment,
  Category,
  Collection,
  ContactMessage,
  Order,
  Product,
  StoreSettings,
} from "@/types";

export const DEMO_SOURCE_WARNING =
  "Mode démonstration actif (stockage JSON local data/demo-db.json). Connectez Supabase pour une persistance PostgreSQL multi-utilisateurs et sécurisée.";

export interface DemoDatabase {
  source: "demo";
  version: 1;
  updatedAt: string;
  categories: Category[];
  collections: Collection[];
  products: Product[];
  orders: Order[];
  appointments: Appointment[];
  contactMessages: ContactMessage[];
  settings: StoreSettings;
}

const DEMO_DB_PATH = path.join(process.cwd(), "data", "demo-db.json");

declare global {
  var __mvDemoDbCache: DemoDatabase | undefined;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function createInitialDemoDatabase(): DemoDatabase {
  return {
    source: "demo",
    version: 1,
    updatedAt: new Date().toISOString(),
    categories: clone(SEED_CATEGORIES),
    collections: clone(SEED_COLLECTIONS),
    products: clone(SEED_PRODUCTS),
    orders: [],
    appointments: [],
    contactMessages: [],
    settings: {
      ...clone(SEED_SETTINGS),
      demoModeBanner: true,
    },
  };
}

/**
 * Charge la base JSON locale de démonstration depuis `data/demo-db.json`.
 * Si le fichier n'existe pas encore, il est initialisé depuis `src/data/catalog-seed.ts`.
 */
export async function readDemoDb(): Promise<DemoDatabase> {
  try {
    const raw = await readFile(DEMO_DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<DemoDatabase>;

    const db: DemoDatabase = {
      source: "demo",
      version: 1,
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      categories: Array.isArray(parsed.categories)
        ? parsed.categories
        : clone(SEED_CATEGORIES),
      collections: Array.isArray(parsed.collections)
        ? parsed.collections
        : clone(SEED_COLLECTIONS),
      products: Array.isArray(parsed.products)
        ? parsed.products
        : clone(SEED_PRODUCTS),
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
      contactMessages: Array.isArray(parsed.contactMessages)
        ? parsed.contactMessages
        : [],
      settings: parsed.settings
        ? { ...clone(SEED_SETTINGS), ...parsed.settings }
        : { ...clone(SEED_SETTINGS), demoModeBanner: true },
    };

    globalThis.__mvDemoDbCache = db;
    return db;
  } catch {
    if (globalThis.__mvDemoDbCache) {
      return globalThis.__mvDemoDbCache;
    }

    const fresh = createInitialDemoDatabase();
    globalThis.__mvDemoDbCache = fresh;
    await persistDemoDb(fresh);
    return fresh;
  }
}

/**
 * Persiste l'état de la base de démonstration sur disque.
 * En environnement serverless en lecture seule, conserve l'état en mémoire sans crasher.
 */
export async function persistDemoDb(db: DemoDatabase): Promise<void> {
  db.updatedAt = new Date().toISOString();
  db.source = "demo";
  globalThis.__mvDemoDbCache = db;

  try {
    await mkdir(path.dirname(DEMO_DB_PATH), { recursive: true });
    await writeFile(DEMO_DB_PATH, JSON.stringify(db, null, 2), "utf8");
  } catch {
    // Environnement en lecture seule (ex: preview serverless) : fallback mémoire actif.
  }
}

/**
 * Applique une mutation atomique simple sur le magasin JSON de démonstration.
 */
export async function mutateDemoDb<T>(
  mutator: (db: DemoDatabase) => T | Promise<T>,
): Promise<T> {
  const db = await readDemoDb();
  const result = await mutator(db);
  await persistDemoDb(db);
  return result;
}
