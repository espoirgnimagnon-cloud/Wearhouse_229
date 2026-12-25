/**
 * WEARHOUSE_229 — Suite de vérifications automatisées (smoke-check)
 *
 * Exécution : node tests/smoke-check.mjs
 * Vérifie de manière rigoureuse :
 *   1. Formatage des prix EUR / XOF et slugify (source réelle src/lib/utils.ts)
 *   2. Génération des URLs WhatsApp produit & panier (source réelle src/lib/whatsapp.ts)
 *   3. Intégrité des 8 modèles .glb (header GLB v2 0x46546C67, version 2, taille cohérente, longueur JSON/BIN)
 *   4. Existence des 11 images et de toutes les URLs /images/* et /models/* de catalog-seed.ts
 *   5. Audit RLS sur supabase/migrations/20261225000001_initial_schema.sql (14 tables)
 *   6. Audit sécurité (absence de secrets exposés dans composants client / pages)
 *   7. Audit des routes internes (ROUTES vs src/app/.../page.tsx)
 *   8. Audit des routes API (API_ROUTES vs src/app/api/.../route.ts)
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    const message = err instanceof Error ? err.message : String(err);
    failures.push({ name, message });
    console.error(`  [FAIL] ${name}\n         -> ${message}`);
  }
}

function readUtf8(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function walkFiles(dir, matcher) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, matcher));
    } else if (!matcher || matcher(full)) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Charge un module TS pur (utils.ts, whatsapp.ts, constants.ts) via Node 24
 * en utilisant esbuild/typescript ou une compilation en mémoire avec `typescript`.
 */
async function loadTsModule(relPath) {
  const ts = (await import("typescript")).default;
  const cache = new Map();

  function resolveTs(specifier, fromFile) {
    let target;
    if (specifier.startsWith("@/")) {
      target = path.join(ROOT, "src", specifier.slice(2));
    } else if (specifier.startsWith(".")) {
      target = path.resolve(path.dirname(fromFile), specifier);
    } else {
      return null; // package externe
    }

    const candidates = [
      target,
      `${target}.ts`,
      `${target}.tsx`,
      path.join(target, "index.ts"),
      path.join(target, "index.tsx"),
    ];
    for (const c of candidates) {
      if (fs.existsSync(c) && fs.statSync(c).isFile()) {
        return c;
      }
    }
    throw new Error(`Impossible de résoudre "${specifier}" depuis ${fromFile}`);
  }

  function loadFile(absFile) {
    if (cache.has(absFile)) return cache.get(absFile);

    const source = fs.readFileSync(absFile, "utf8");
    const transpiled = ts.transpileModule(source, {
      fileName: absFile,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText;

    const mod = { exports: {} };
    cache.set(absFile, mod.exports);

    const customRequire = (id) => {
      const resolved = resolveTs(id, absFile);
      if (resolved) {
        return loadFile(resolved);
      }
      if (id === "clsx") {
        return { clsx: (...args) => args.filter(Boolean).join(" ") };
      }
      if (id === "tailwind-merge") {
        return { twMerge: (s) => s };
      }
      throw new Error(`Dépendance non mockée : ${id} (demandée par ${absFile})`);
    };

    const fn = new Function("exports", "require", "module", transpiled);
    fn(mod.exports, customRequire, mod);
    cache.set(absFile, mod.exports);
    return mod.exports;
  }

  return loadFile(path.join(ROOT, relPath));
}

async function main() {
  console.log("=== WEARHOUSE_229 — Smoke Check ===\n");

  const utils = await loadTsModule("src/lib/utils.ts");
  const whatsapp = await loadTsModule("src/lib/whatsapp.ts");
  const constants = await loadTsModule("src/lib/constants.ts");

  /* 1. Formatage prix & slugify */
  console.log("1. Utilitaires (formatPrice EUR/XOF & slugify)");

  test("formatPrice EUR formate 890 € en fr-FR", () => {
    const out = utils.formatPrice(890, "EUR").replace(/\u202F|\u00A0/g, " ");
    assert.equal(out, "890,00 €");
  });

  test("formatPrice EUR avec showFreeLabel pour 0", () => {
    assert.equal(utils.formatPrice(0, "EUR", { showFreeLabel: true }), "Offerte");
  });

  test("formatPrice XOF sans décimales avec symbole FCFA", () => {
    const out = utils.formatPrice(100000, "XOF").replace(/\u202F|\u00A0/g, " ");
    assert.equal(out, "100 000 FCFA");
  });

  test("formatPrice convertFromEur EUR -> XOF utilise taux fixe 655.957", () => {
    const out = utils
      .formatPrice(100, "XOF", { convertFromEur: true })
      .replace(/\u202F|\u00A0/g, " ");
    assert.equal(out, "65 596 FCFA");
  });

  test("formatPrice gère NaN/Infinity sans planter", () => {
    const out = utils.formatPrice(Number.NaN, "EUR").replace(/\u202F|\u00A0/g, " ");
    assert.equal(out, "0,00 €");
  });

  test("slugify normalise accents, apostrophes et espaces", () => {
    assert.equal(
      utils.slugify("Manteau croisé d'hiver — Édition Limitée!"),
      "manteau-croise-d-hiver-edition-limitee",
    );
    assert.equal(utils.slugify("  Robe drapée   Soie  "), "robe-drapee-soie");
  });

  /* 2. Génération des URLs WhatsApp */
  console.log("\n2. Génération des URLs WhatsApp");

  test("sanitizeWhatsAppNumber nettoie les caractères non numériques", () => {
    assert.equal(whatsapp.sanitizeWhatsAppNumber("+33 6 12-34-56-78"), "33612345678");
    assert.equal(whatsapp.sanitizeWhatsAppNumber("123"), "33600000000");
  });

  test("buildWhatsAppProductUrl inclut nom, SKU, prix, couleur, taille, quantité", () => {
    const rawUrl = whatsapp.buildWhatsAppProductUrl({
      whatsappNumber: "+33 6 99 88 77 66",
      productName: "Manteau croisé Soren",
      sku: "W229-001-CAM-M",
      price: 890,
      currency: "EUR",
      color: "Camel",
      size: "M",
      quantity: 2,
      productUrl: "https://wearhouse-229.vercel.app/produits/manteau-croise-soren",
      inquiryType: "order",
    });

    const parsed = new URL(rawUrl);
    assert.equal(parsed.origin, "https://wa.me");
    assert.equal(parsed.pathname, "/33699887766");
    const text = (parsed.searchParams.get("text") ?? "").replace(/\u202F|\u00A0/g, " ");
    assert.match(text, /Manteau croisé Soren/);
    assert.match(text, /W229-001-CAM-M/);
    assert.match(text, /890,00 €/);
    assert.match(text, /1 780,00 €/);
    assert.match(text, /Camel/);
    assert.match(text, /Taille : M/);
    assert.match(text, /Quantité : 2/);
  });

  test("buildWhatsAppCartUrl inclut tous les articles, SKU, quantités, couleurs, tailles et total", () => {
    const rawUrl = whatsapp.buildWhatsAppCartUrl({
      whatsappNumber: "+221 77 000 00 00",
      orderReference: "W229-CMD-202612-ABCDEF",
      customerName: "Aïcha Diop",
      customerCity: "Dakar",
      currency: "XOF",
      items: [
        {
          name: "Veste en denim brute Turenne",
          sku: "W229-003-IND-L",
          price: 220000,
          currency: "XOF",
          quantity: 1,
          sizeCode: "L",
          colorName: "Indigo brut",
        },
        {
          name: "Chemise en lin lavé Alba",
          sku: "W229-005-ECR-S",
          price: 145000,
          currency: "XOF",
          quantity: 2,
          sizeCode: "S",
          colorName: "Écru naturel",
        },
      ],
    });

    const parsed = new URL(rawUrl);
    assert.equal(parsed.origin, "https://wa.me");
    assert.equal(parsed.pathname, "/221770000000");
    const text = (parsed.searchParams.get("text") ?? "").replace(/\u202F|\u00A0/g, " ");
    assert.match(text, /W229-CMD-202612-ABCDEF/);
    assert.match(text, /Veste en denim brute Turenne/);
    assert.match(text, /W229-003-IND-L/);
    assert.match(text, /Indigo brut/);
    assert.match(text, /Taille: L/);
    assert.match(text, /Chemise en lin lavé Alba/);
    assert.match(text, /W229-005-ECR-S/);
    assert.match(text, /Qté: 2/);
    assert.match(text, /510 000 FCFA/);
    assert.match(text, /Aïcha Diop/);
    assert.match(text, /Dakar/);
  });

  /* 3. Validation des 8 fichiers .glb */
  console.log("\n3. Assets 3D (.glb) & images");

  const expectedGlbs = [
    "blouson-cuir.glb",
    "chemise-lin.glb",
    "manteau-laine.glb",
    "pantalon-laine.glb",
    "pull-merinos.glb",
    "robe-drapee.glb",
    "tshirt-coton.glb",
    "veste-denim.glb",
  ];

  test("Les 8 fichiers .glb existent, ont le magic 0x46546C67, version 2 et une structure valide", () => {
    const modelsDir = path.join(ROOT, "public", "models");
    const actualGlbs = fs
      .readdirSync(modelsDir)
      .filter((f) => f.endsWith(".glb"))
      .sort();
    assert.deepEqual(actualGlbs, expectedGlbs.slice().sort());

    for (const file of expectedGlbs) {
      const fullPath = path.join(modelsDir, file);
      const buf = fs.readFileSync(fullPath);
      assert.ok(buf.length >= 100_000, `${file} trop petit (${buf.length} octets)`);
      assert.ok(buf.length <= 5_000_000, `${file} trop volumineux (${buf.length} octets)`);

      const magic = buf.readUInt32LE(0);
      const version = buf.readUInt32LE(4);
      const declaredLength = buf.readUInt32LE(8);
      assert.equal(
        magic,
        0x46546c67,
        `${file}: magic invalide (0x${magic.toString(16)})`,
      );
      assert.equal(version, 2, `${file}: version GLB invalide (${version})`);
      assert.equal(
        declaredLength,
        buf.length,
        `${file}: longueur déclarée (${declaredLength}) != taille disque (${buf.length})`,
      );

      // Vérifie le premier chunk JSON (0x4E4F534A)
      const jsonChunkLength = buf.readUInt32LE(12);
      const jsonChunkType = buf.readUInt32LE(16);
      assert.equal(jsonChunkType, 0x4e4f534a, `${file}: chunk 0 n'est pas JSON`);
      const jsonText = buf.subarray(20, 20 + jsonChunkLength).toString("utf8");
      const gltf = JSON.parse(jsonText);
      assert.equal(gltf.asset?.version, "2.0", `${file}: asset.version != 2.0`);
      assert.ok(Array.isArray(gltf.meshes) && gltf.meshes.length > 0, `${file}: aucun mesh`);
      assert.ok(Array.isArray(gltf.nodes) && gltf.nodes.length > 0, `${file}: aucun node`);
    }
  });

  const expectedImages = [
    "boutique-atelier.jpg",
    "collection-atelier-denim.jpg",
    "collection-matieres-brutes.jpg",
    "collection-nocturne.jpg",
    "collection-silhouette.jpg",
    "hero-editorial.jpg",
    "prod-camel-coat.jpg",
    "prod-denim-jacket.jpg",
    "prod-leather-jacket.jpg",
    "prod-linen-shirt.jpg",
    "prod-merino-sweater.jpg",
  ];

  test("Les 11 images éditoriales/produits existent et sont des JPEG valides (> 50 Ko)", () => {
    const imgDir = path.join(ROOT, "public", "images");
    const actualImages = fs
      .readdirSync(imgDir)
      .filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f))
      .sort();
    assert.deepEqual(actualImages, expectedImages.slice().sort());

    for (const file of expectedImages) {
      const buf = fs.readFileSync(path.join(imgDir, file));
      assert.ok(buf.length > 50_000, `${file} trop petit (${buf.length} octets)`);
      assert.equal(buf[0], 0xff, `${file}: magic JPEG octet 0 invalide`);
      assert.equal(buf[1], 0xd8, `${file}: magic JPEG octet 1 invalide`);
      assert.equal(buf[2], 0xff, `${file}: magic JPEG octet 2 invalide`);
    }
  });

  test("Toutes les URLs /images/* et /models/* de src/data/catalog-seed.ts existent sur disque et tous les assets sont référencés", () => {
    const seedContent = readUtf8("src/data/catalog-seed.ts");
    const refs = [...new Set(seedContent.match(/\/(?:images|models)\/[a-zA-Z0-9._-]+/g) ?? [])];
    assert.ok(refs.length >= 18, `Nombre de références seed inattendu : ${refs.length}`);

    for (const ref of refs) {
      const diskPath = path.join(ROOT, "public", ref.replace(/^\//, ""));
      assert.ok(fs.existsSync(diskPath), `Asset référencé manquant sur disque : ${ref}`);
    }

    // Vérifie que chacune des 11 images et 8 modèles .glb est référencée au moins une fois dans src/
    const srcFiles = walkFiles(path.join(ROOT, "src"), (f) => /\.(ts|tsx)$/.test(f));
    const allSrcContent = srcFiles.map((f) => fs.readFileSync(f, "utf8")).join("\n");
    for (const file of expectedImages) {
      assert.ok(
        allSrcContent.includes(`/images/${file}`),
        `Image non référencée dans src/ : /images/${file}`,
      );
    }
    for (const file of expectedGlbs) {
      assert.ok(
        allSrcContent.includes(`/models/${file}`),
        `Modèle 3D non référencé dans src/ : /models/${file}`,
      );
    }
  });

  /* 4. Audit RLS SQL */
  console.log("\n4. Audit RLS Supabase");

  test("Les 14 tables de la migration initiale ont ENABLE ROW LEVEL SECURITY", () => {
    const sql = readUtf8("supabase/migrations/20261225000001_initial_schema.sql");
    const tables = [
      ...sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z0-9_]+)/gi),
    ].map((m) => m[1].toLowerCase());

    assert.equal(tables.length, 14, `Attendu 14 tables, trouvé ${tables.length}: ${tables.join(", ")}`);

    for (const table of tables) {
      const rlsRegex = new RegExp(
        `alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security\\s*;`,
        "i",
      );
      assert.ok(rlsRegex.test(sql), `RLS non activé sur public.${table}`);

      const policyRegex = new RegExp(`on\\s+public\\.${table}\\b`, "i");
      assert.ok(policyRegex.test(sql), `Aucune politique RLS trouvée sur public.${table}`);
    }
  });

  /* 5. Audit sécurité */
  console.log("\n5. Audit sécurité (secrets & composants client)");

  test("Aucun secret serveur exposé dans src/components/**, pages ou fichiers 'use client'", () => {
    const files = walkFiles(path.join(ROOT, "src"), (f) => /\.(ts|tsx|js|jsx)$/.test(f));
    const forbidden = [
      /SUPABASE_SERVICE_ROLE_KEY/,
      /ADMIN_SESSION_SECRET/,
      /DEMO_ADMIN_PASSWORD/,
      /NEXT_PUBLIC_[A-Z_]*(?:SECRET|PASSWORD|SERVICE_ROLE)/,
      /sk_live_[a-zA-Z0-9]+/,
      /sk_test_[a-zA-Z0-9]+/,
    ];

    const violations = [];
    for (const file of files) {
      const rel = path.relative(ROOT, file).replace(/\\/g, "/");
      const content = fs.readFileSync(file, "utf8");
      const isClient =
        /^["']use client["'];?/m.test(content.slice(0, 200)) ||
        rel.startsWith("src/components/") ||
        /\/page\.tsx$/.test(rel);

      if (!isClient) continue;

      for (const re of forbidden) {
        if (re.test(content)) {
          violations.push(`${rel} correspond à ${re}`);
        }
      }
    }
    assert.deepEqual(violations, [], `Secrets détectés côté client :\n${violations.join("\n")}`);
  });

  /* 6. Audit des routes internes (ROUTES vs page.tsx) */
  console.log("\n6. Audit des routes internes (ROUTES)");

  test("Toutes les routes définies dans ROUTES correspondent à un src/app/**/page.tsx", () => {
    const routeValues = [];
    function collect(obj) {
      for (const v of Object.values(obj)) {
        if (typeof v === "string") {
          routeValues.push(v);
        } else if (typeof v === "function") {
          routeValues.push(v("exemple-slug"));
        } else if (v && typeof v === "object") {
          collect(v);
        }
      }
    }
    collect(constants.ROUTES);

    const uniquePaths = [...new Set(routeValues.map((r) => r.split(/[?#]/)[0]))];
    const pageFiles = walkFiles(path.join(ROOT, "src", "app"), (f) =>
      f.endsWith(`${path.sep}page.tsx`),
    );
    const patterns = pageFiles.map((f) => {
      const rel = path
        .relative(path.join(ROOT, "src", "app"), path.dirname(f))
        .replace(/\\/g, "/");
      const normalized = rel === "" ? "/" : `/${rel}`;
      const regexStr = `^${normalized.replace(/\[[^\]]+\]/g, "[^/]+")}$`;
      return new RegExp(regexStr);
    });

    for (const p of uniquePaths) {
      assert.ok(
        patterns.some((re) => re.test(p)),
        `Aucune page Next.js trouvée pour la route ROUTES "${p}"`,
      );
    }
  });

  /* 7. Audit des routes API (API_ROUTES vs route.ts) */
  console.log("\n7. Audit des routes API (API_ROUTES)");

  test("Toutes les routes API_ROUTES correspondent à un src/app/api/**/route.ts", () => {
    const apiValues = [];
    function collect(obj) {
      for (const v of Object.values(obj)) {
        if (typeof v === "string") {
          apiValues.push(v);
        } else if (typeof v === "function") {
          apiValues.push(v("test-id"));
        } else if (v && typeof v === "object") {
          collect(v);
        }
      }
    }
    collect(constants.API_ROUTES);

    const uniquePaths = [...new Set(apiValues)];
    const routeFiles = walkFiles(path.join(ROOT, "src", "app", "api"), (f) =>
      f.endsWith(`${path.sep}route.ts`),
    );
    const patterns = routeFiles.map((f) => {
      const rel = path
        .relative(path.join(ROOT, "src", "app"), path.dirname(f))
        .replace(/\\/g, "/");
      const regexStr = `^/${rel.replace(/\[[^\]]+\]/g, "[^/]+")}$`;
      return new RegExp(regexStr);
    });

    for (const p of uniquePaths) {
      assert.ok(
        patterns.some((re) => re.test(p)),
        `Aucun Route Handler trouvé pour API_ROUTES "${p}"`,
      );
    }
  });

  console.log("\n=== RÉSUMÉ ===");
  console.log(`Tests réussis : ${passed}`);
  console.log(`Tests échoués : ${failed}`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Erreur fatale smoke-check:", err);
  process.exit(1);
});
