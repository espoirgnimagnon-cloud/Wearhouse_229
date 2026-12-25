# WEARHOUSE_229 — Rapport Qualité, Sécurité & Performance (QA)

- **Date de vérification** : 25 décembre 2026
- **Environnement** : Windows (PowerShell 5.1), Node.js `v24.21.0`, Next.js `16.5.3` (Turbopack, `cacheComponents: true`, `partialPrefetching: true`), React `19.3.1`, TypeScript `^5`
- **Responsable** : Agent 6 (Qualité, Sécurité & Performance)
- **Statut global** : **PASS (checks statiques, build production & smoke-check)** — Recette navigateur manuelle / WebGL / mobile restante (documentée en section 8).

---

## 1. Synthèse exécutive

| Vérification | Commande exécutée | Résultat initial | Résultat final |
|---|---|---|---|
| Compilation TypeScript | `npx tsc --noEmit` | ✅ EXIT 0 (0 erreur) | ✅ EXIT 0 (revérifié également dans `next build`) |
| ESLint | `npm run lint` | ❌ EXIT 1 (13 erreurs, 10 warnings) | ✅ EXIT 0 (0 erreur, 8 warnings non bloquants `<img>` admin) |
| Build production Next.js 16.5 | `npm run build` | ❌ EXIT 1 (3 blocages `cacheComponents`) | ✅ EXIT 0 (26/26 pages générées, `cacheComponents` + `partialPrefetching` actifs) |
| Smoke-check automatisé | `node tests/smoke-check.mjs` | ❌ 15/16 (assertion nb refs seed = 19 au lieu de 18) | ✅ EXIT 0 (16/16 tests réussis) |
| Intégrité `.glb` (8 fichiers) | Script `smoke-check.mjs` | ✅ 8/8 valides (GLB v2 `0x46546C67`) | ✅ 8/8 valides |
| Intégrité images (11 fichiers) | Script `smoke-check.mjs` | ✅ 11/11 JPEG valides & référencés | ✅ 11/11 valides & référencés |
| Audit RLS SQL (14 tables) | Script `smoke-check.mjs` + scan SQL | ✅ 14/14 tables avec RLS + policies | ✅ 14/14 tables protégées |
| Audit secrets exposés | Scan regex + `smoke-check.mjs` | ✅ 0 secret exposé côté client | ✅ 0 secret exposé côté client |

---

## 2. Anomalies détectées et corrections appliquées

### 2.1. Erreurs ESLint initiales (13 erreurs, 10 warnings → 0 erreur, 8 warnings)

1. **`react-hooks/set-state-in-effect` (10 composants utilisant `useEffect(() => setMounted(true), [])`)** :
   - Fichiers corrigés :
     - `src/app/favoris/page.tsx`
     - `src/app/panier/page.tsx`
     - `src/components/layout/CartDrawer.tsx`
     - `src/components/layout/MobileMenu.tsx`
     - `src/components/layout/SearchOverlay.tsx`
     - `src/components/layout/StorefrontHeader.tsx`
     - `src/components/product/ProductCard.tsx`
     - `src/components/product/ProductDetailClient.tsx`
     - `src/components/ui/Drawer.tsx`
     - `src/components/ui/Modal.tsx`
   - **Correction** : remplacement du pattern `useState(false) + useEffect(() => setMounted(true))` par `useSyncExternalStore(emptySubscribe, () => true, () => false)` (pattern officiel React 19 sans re-render en cascade).

2. **`react-hooks/set-state-in-effect` dans `src/components/product/BoutiqueClient.tsx`** :
   - Synchronisation de `searchParams` vers `query` / `filters` dans un `useEffect`.
   - **Correction** : ajustement d'état pendant le rendu basé sur `prevSearchParamsKey` (recommandation officielle React).

3. **`react-hooks/set-state-in-effect` + 2 warnings `@typescript-eslint/no-unused-vars` dans `src/components/three/GarmentViewer3D.tsx`** :
   - `detectWebGLSupport()` appelé dans `useEffect` avec `setWebglReady` / `setWebglReason`, et paramètres `_error, _info` inutilisés dans `componentDidCatch`.
   - **Correction** : détection WebGL via `useSyncExternalStore` avec snapshot client mis en cache (`getWebGLSnapshot`) et signature `componentDidCatch()` sans paramètres inutilisés.

4. **`react-hooks/immutability` dans `src/components/three/GarmentModel.tsx`** :
   - Mutation directe `arr[i] = bx + waveX` sur la vue `Float32Array` issue de `deformableRef.current` dans `useFrame`.
   - **Correction** : extraction des fonctions pures `applyDrapeWave` et `relaxDrapeWave` utilisant les accesseurs officiels `THREE.BufferAttribute.setX / setZ`.

5. **Warnings restants (8 warnings `@next/next/no-img-element`)** :
   - Localisés exclusivement dans les aperçus de l'interface `/admin` (`AdminCollectionsTab.tsx`, `AdminOrdersTab.tsx`, `AdminProductsTab.tsx`, `AdminSettingsTab.tsx`), qui affichent des URLs potentiellement arbitraires ou prévisualisées avant enregistrement. Non bloquants pour le storefront public (qui utilise `next/image`).

### 2.2. Erreurs de build Next.js 16.5 (`cacheComponents: true`) — 3 blocages corrigés

1. **`src/app/admin/page.tsx`** :
   - **Erreur initiale** : `Route segment config "dynamic" is not compatible with nextConfig.cacheComponents`.
   - **Correction** : suppression de `export const dynamic = "force-dynamic";` et isolation du contenu dynamique (`getAdminSession()`, `searchParams`, requêtes repository) dans `<AdminPageContent />` enveloppé par `<Suspense fallback={<AdminLoadingFallback />}>`.

2. **`src/components/layout/StorefrontFooter.tsx` & `src/components/contact/ContactPageClient.tsx`** :
   - **Erreur initiale** (prerender `/_not-found` et `/boutique`) : `Next.js encountered the unstable value new Date() in a Client Component`.
   - **Correction** :
     - `StorefrontFooter.tsx` : année de copyright statique `2026` (évite tout blocage de prerender dans le shell global).
     - `ContactPageClient.tsx` : calcul de la date minimale `tomorrow` déporté côté client via `useSyncExternalStore` avec snapshot mis en cache (`getTomorrowIsoSnapshot`, retourne `""` lors du SSR/prerender).

3. **`src/app/layout.tsx`** :
   - **Erreur initiale** (prerender `/collections/[slug]`) : `Next.js encountered URL data usePathname() in a Client Component outside of <Suspense>` déclenchée par le `fallback` de `<Suspense>` qui rendait `<StorefrontShell>` (lequel appelle `usePathname()`).
   - **Correction** : remplacement du `fallback` du `<Suspense>` racine par un conteneur structurel neutre sans hook de navigation (`<div className="flex min-h-[100dvh] flex-col bg-alabaster text-obsidian"><main className="flex-1">{children}</main></div>`), tandis que `<StorefrontShellLoader>` (à l'intérieur de `<Suspense>`) rend le shell complet.

### 2.3. Test smoke-check — faux positif corrigé

- Le test initial attendait `>= 19` références dans `src/data/catalog-seed.ts`, alors que le seed contient **18** références uniques (10 images + 8 `.glb`), la 11e image (`/images/boutique-atelier.jpg`) étant référencée dans `src/components/home/HomeBoutiqueInvite.tsx:83` et `src/components/contact/ContactPageClient.tsx:211`.
- Le test vérifie désormais : (1) que toutes les références de `catalog-seed.ts` existent sur disque, et (2) que **100 % des 11 images et 8 `.glb`** de `public/` sont référencées au moins une fois dans `src/`.

---

## 3. Résultat final du build production Next.js 16.5

Exécution : `npm run build` → `BUILD_EXIT:0`
- Flags actifs : `Cache Components enabled`, `Partial Prefetching enabled`
- Compilation Turbopack : `✓ Compiled successfully in 9.8s`
- TypeScript : `✓ Finished TypeScript in 29.2s`
- Prerender : `✓ Generating static pages using 3 workers (26/26) in 3.4s`

Cartographie des routes buildées :
- `○` (Static) : `/manifest.webmanifest`, `/robots.txt`
- `◐` (Partial Prerender) : `/`, `/_not-found`, `/admin`, `/boutique`, `/collections`, `/collections/[slug]`, `/contact`, `/favoris`, `/panier`, `/produits/[slug]`
- `ƒ` (Dynamic) : `/sitemap.xml` + 15 routes API (`/api/appointments`, `/api/appointments/[id]`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/session`, `/api/categories`, `/api/collections`, `/api/collections/[id]`, `/api/contact`, `/api/orders`, `/api/orders/[id]`, `/api/products`, `/api/products/[id]`, `/api/settings`, `/api/upload`).

---

## 4. Validation des assets 3D (.glb) et images

Tous les assets sont vérifiés par `tests/smoke-check.mjs` (header binaire, longueur déclarée = taille disque, version GLB 2.0, chunk JSON valide avec `meshes` et `nodes` non vides, header JPEG `FF D8 FF`, référencement dans `src/`).

### 4.1. Modèles 3D (`public/models/` — 8 fichiers, 3,16 Mo total)

| Fichier | Taille (octets) | Header GLB | Statut |
|---|---:|---|---|
| `blouson-cuir.glb` | 429 160 | `0x46546C67` v2 | ✅ Valide & référencé |
| `chemise-lin.glb` | 400 468 | `0x46546C67` v2 | ✅ Valide & référencé |
| `manteau-laine.glb` | 468 368 | `0x46546C67` v2 | ✅ Valide & référencé |
| `pantalon-laine.glb` | 374 540 | `0x46546C67` v2 | ✅ Valide & référencé |
| `pull-merinos.glb` | 441 720 | `0x46546C67` v2 | ✅ Valide & référencé |
| `robe-drapee.glb` | 384 792 | `0x46546C67` v2 | ✅ Valide & référencé |
| `tshirt-coton.glb` | 260 384 | `0x46546C67` v2 | ✅ Valide & référencé |
| `veste-denim.glb` | 405 692 | `0x46546C67` v2 | ✅ Valide & référencé |

### 4.2. Images (`public/images/` — 11 fichiers, 6,14 Mo total)

| Fichier | Taille (octets) | Format | Statut |
|---|---:|---|---|
| `boutique-atelier.jpg` | 623 448 | JPEG | ✅ Valide & référencée (`HomeBoutiqueInvite`, `ContactPageClient`) |
| `collection-atelier-denim.jpg` | 617 567 | JPEG | ✅ Valide & référencée |
| `collection-matieres-brutes.jpg` | 715 183 | JPEG | ✅ Valide & référencée |
| `collection-nocturne.jpg` | 580 968 | JPEG | ✅ Valide & référencée |
| `collection-silhouette.jpg` | 562 455 | JPEG | ✅ Valide & référencée |
| `hero-editorial.jpg` | 591 278 | JPEG | ✅ Valide & référencée |
| `prod-camel-coat.jpg` | 452 211 | JPEG | ✅ Valide & référencée |
| `prod-denim-jacket.jpg` | 523 448 | JPEG | ✅ Valide & référencée |
| `prod-leather-jacket.jpg` | 434 063 | JPEG | ✅ Valide & référencée |
| `prod-linen-shirt.jpg` | 375 171 | JPEG | ✅ Valide & référencée |
| `prod-merino-sweater.jpg` | 569 006 | JPEG | ✅ Valide & référencée |

---

## 5. Audit de sécurité & RLS

### 5.1. Exposition des secrets
- Scan statique sur `src/**` pour `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_SESSION_SECRET`, `DEMO_ADMIN_PASSWORD`, `NEXT_PUBLIC_*SECRET*`, `sk_live_`, `sk_test_` :
  - `SUPABASE_SERVICE_ROLE_KEY` : uniquement dans `src/lib/supabase/server.ts` (protégé par `assertServerContext()`).
  - `ADMIN_SESSION_SECRET` et `DEMO_ADMIN_PASSWORD` : uniquement dans `src/lib/auth/admin-session.ts` (import `node:crypto` + `next/headers`, serveur uniquement).
  - Aucune occurrence dans `src/components/**`, `src/app/**/page.tsx`, ni aucun fichier `"use client"`.
- `dangerouslySetInnerHTML` : présent uniquement dans `src/app/layout.tsx` et `src/app/produits/[slug]/page.tsx` pour injecter `JSON.stringify(...)` de schémas JSON-LD structurés (`<script type="application/ld+json">`).

### 5.2. Authentification admin & validation API
- Toutes les mutations d'administration (`POST/PATCH/DELETE` sur `products`, `collections`, `PATCH` sur `orders/[id]`, `appointments/[id]`, `settings`, `POST` sur `upload`) et les lectures sensibles (`GET` sur `orders`, `orders/[id]`, `appointments`, `appointments/[id]`, `contact`) appellent `requireAdminSession()`.
- Validation Zod (`safeParse` + `formatZodErrors`) vérifiée sur toutes les routes de saisie/mutation : `appointments`, `appointments/[id]`, `auth/login`, `collections`, `collections/[id]`, `contact`, `orders`, `orders/[id]`, `products`, `products/[id]`, `settings`, `upload`.
- `POST /api/orders` recalcule systématiquement les prix/totaux côté serveur et force `status: "pending"` / `paymentStatus: "unpaid"`.
- `POST /api/appointments` force le statut initial `"pending"`.
- Session démo : cookie `httpOnly`, `sameSite: "lax"`, `secure: isProduction()`, signé HMAC-SHA256 comparé via `crypto.timingSafeEqual`. Aucun mot de passe codé en dur (`503 DEMO_AUTH_NOT_CONFIGURED` si `DEMO_ADMIN_PASSWORD` est absent hors Supabase).
- En-têtes HTTP configurés dans `next.config.ts` : `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`.

### 5.3. Point de vigilance sécurité (recommandation future)
- Ajouter un en-tête `Content-Security-Policy` (CSP) explicite adapté à Three.js/WebGL et Supabase Storage avant la mise en production finale.
- Sur `POST /api/orders`, `POST /api/appointments`, `POST /api/contact`, `POST /api/auth/login` : envisager un rate-limiting (ex. Vercel WAF / Upstash Redis) en production.
- En mode démo sans `ADMIN_SESSION_SECRET`, un secret éphémère en mémoire est généré (`globalThis.__mvEphemeralSessionSecret`) : définir `ADMIN_SESSION_SECRET` dans l'environnement en cas de déploiement multi-instance hors Supabase.
- Pour le JSON-LD (`dangerouslySetInnerHTML`), échapper `<` en `\u003c` dans `JSON.stringify` si des champs produits saisis en admin pouvaient contenir `</script>`.

### 5.4. Politiques RLS Supabase (`supabase/migrations/20261225000001_initial_schema.sql`)
Vérification automatisée : **14/14 tables** disposent de `ENABLE ROW LEVEL SECURITY` et d'au moins une politique `CREATE POLICY` :
`profiles`, `categories`, `collections`, `products`, `product_variants`, `collection_products`, `product_images`, `product_3d_models`, `inventory`, `orders`, `order_items`, `appointments`, `store_settings`, `contact_messages`.

---

## 6. Suite de tests automatisés (`tests/smoke-check.mjs`)

Commande exécutée : `node tests/smoke-check.mjs` → `SMOKE_EXIT:0` (**16/16 réussis, 0 échec**).
Couverture :
1. `formatPrice` (EUR fr-FR, `showFreeLabel`, XOF sans décimales, conversion EUR→XOF taux `655.957`, garde `NaN`) et `slugify`.
2. `sanitizeWhatsAppNumber`, `buildWhatsAppProductUrl` et `buildWhatsAppCartUrl` (nom, SKU, prix unitaire/total, couleur, taille, quantité, référence commande, ville).
3. Intégrité binaire des 8 `.glb` (magic `0x46546C67`, version 2, longueur exacte, chunk JSON `asset.version === "2.0"`, présence `meshes`/`nodes`).
4. Intégrité des 11 JPEG (`FF D8 FF`, > 50 Ko) et référencement complet depuis `src/data/catalog-seed.ts` et `src/`.
5. Audit RLS des 14 tables SQL.
6. Audit absence de secrets côté client.
7. Cohérence de toutes les routes `ROUTES` avec `src/app/**/page.tsx`.
8. Cohérence de toutes les routes `API_ROUTES` avec `src/app/api/**/route.ts`.

---

## 7. Performance, accessibilité & mobile (audit statique)

- **Performance** :
  - `next/image` avec formats `avif` / `webp` activés dans `next.config.ts`.
  - Chargement paresseux du viewer 3D (`next/dynamic` dans `ProductDetailClient.tsx`) et préchargement sélectif `.glb`.
  - Garde-fou mobile dans `GarmentModel.tsx` (déformation vertex limitée aux maillages `<= 22 000` sommets, anisotropie bornée à `4`, zéro allocation GC par frame dans `useFrame`).
  - Poids total `.glb` raisonnable (260 Ko à 468 Ko par pièce).
  - **Piste d'optimisation** : compresser ou redimensionner certaines images JPEG de `public/images/` (ex. `collection-matieres-brutes.jpg` à 715 Ko) si le LCP brut en dev est inspecté sans CDN d'images.
- **Accessibilité** :
  - Langue `<html lang="fr">`, polices Google (`Cormorant_Garamond`, `Inter`) avec `display: "swap"`.
  - Support strict de `prefers-reduced-motion: reduce` dans `src/app/globals.css` (animations, transitions, skeletons) et dans les composants 3D / Framer Motion.
  - `role="status"` / `role="alert"` sur les retours de formulaires, fermeture `Escape` et restauration du focus dans `Drawer`/`Modal`, `aria-hidden="true"` sur les icônes décoratives.
- **Non testé à ce stade** (audit statique uniquement, pas de serveur lancé ni de navigateur piloté dans cette passe) : scores Lighthouse réels (LCP/CLS/INP), contraste WCAG mesuré au pixel, rendu WebGL effectif sur GPU/mobile iOS Safari & Android Chrome, navigation clavier complète.

---

## 8. Étapes de recette navigateur restantes

À exécuter avant mise en ligne (avec `npm run start` après `npm run build`, puis sur staging Vercel) :

1. **Parcours client complet** : `/` → `/boutique` (filtres catégorie/matière/taille/couleur/prix/3D + tri + recherche `Cmd+K`) → `/collections` → `/collections/[slug]` → `/produits/[slug]` → `/favoris` → `/panier` → création de commande test (`POST /api/orders`).
2. **Viewer 3D WebGL** : vérifier sur desktop (Chrome/Firefox/Safari) et mobile (iOS/Android) le chargement des 8 `.glb`, le changement dynamique de couleur/matière, les presets caméra, le plein écran, le bouton plein/pause drapé, le fallback 2D si WebGL est désactivé.
3. **Parcours WhatsApp** : cliquer sur les liens générés depuis une fiche produit et depuis le panier / confirmation de commande et vérifier le pré-remplissage dans WhatsApp Web/Mobile.
4. **Contact & Rendez-vous** : tester les deux formulaires de `/contact` (validation erreurs champs invalides + soumission valide) et vérifier la présence dans `/admin`.
5. **Espace `/admin`** :
   - Sans variable `DEMO_ADMIN_PASSWORD` ni Supabase → vérifier le message explicite `503`.
   - Avec `DEMO_ADMIN_PASSWORD` (ou Supabase Auth admin) → tester login, CRUD produit, CRUD collection, upload image/modèle, changement de statut commande/RDV, édition paramètres boutique, logout.
6. **Audit Lighthouse & Accessibilité** : lancer Chrome DevTools Lighthouse (Desktop & Mobile) sur `/`, `/boutique`, `/produits/manteau-croise-soren` (vérifier LCP < 2,5 s, CLS < 0,1, Accessibilité >= 90, SEO >= 90, contrastes `taupe` / `brass` sur `alabaster`).
7. **Recette Supabase réelle** : appliquer `20261225000001_initial_schema.sql`, `storage_setup.sql`, `seed.sql` et tester les politiques RLS avec un utilisateur anonyme, un client authentifié et un administrateur.
