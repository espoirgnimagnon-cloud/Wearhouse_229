# Architecture Logicielle — WEARHOUSE_229

> Boutique de mode 3D immersive haut de gamme construite avec **Next.js 16 (App Router)**, **React 19**, **TypeScript strict**, **Tailwind CSS v4**, **Three.js / React Three Fiber** et **Supabase** (avec repli démonstration automatique).

---

## 1. Vue d'ensemble

WEARHOUSE_229 sépare strictement :
1. **La couche de présentation (UI & Pages App Router)** : composants Server/Client au rendu éditorial luxe.
2. **Le moteur 3D modulaire** : inspection temps réel des vêtements (GLB/GLTF réels ou silhouettes procédurales haute fidélité avec matériaux PBR réalistes par tissu).
3. **La couche domaine & validation** : types stricts partagés (`src/types/index.ts`), constantes (`src/lib/constants.ts`), schémas de validation et formatage (`src/lib/utils.ts`).
4. **La couche Repository (Supabase / Démo)** : interface unique permettant de basculer de façon transparente entre Postgres/Storage Supabase et un jeu de données de démonstration typé.
5. **La couche API & Administration** : routes Next.js App Router sécurisées, gestion des commandes WhatsApp, des rendez-vous d'essayage, des messages de contact, des paramètres boutique et des téléversements.

```mermaid
flowchart TD
  Client["Navigateur Client (Desktop / Mobile)"] --> AppRouter["Next.js 16 App Router (SSR / RSC)"]
  AppRouter --> UI["Composants UI & Panier/Favoris"]
  AppRouter --> Viewer3D["Moteur 3D (Three.js / R3F + PBR)"]
  UI --> API["Route Handlers /api/*"]
  API --> Validation["Validation & Contrôle d'accès Admin"]
  Validation --> Repo["Couche Repository (Contrat unique)"]
  Repo -->|"Supabase configuré"| Supabase["Supabase (Postgres + Auth + Storage)"]
  Repo -->|"Mode démonstration"| DemoStore["Store Démo en mémoire / seed typé"]
  API --> Payment["Adaptateurs Paiement (WhatsApp, COD, ext.)"]
```

---

## 2. Arborescence cible

```text
WEARHOUSE_229/
├── docs/
│   ├── ARCHITECTURE.md
│   └── CONVENTIONS.md
├── public/
│   ├── images/               # Visuels éditoriaux & fallback
│   └── models/               # Modèles .glb/.gltf optionnels
├── supabase/
│   ├── migrations/           # Schéma SQL, index, RLS, triggers
│   └── seed.sql              # Données initiales optionnelles
├── src/
│   ├── app/                  # Routes App Router (vitrine + admin + API)
│   │   ├── (store)/          # Pages publiques (accueil, catalogue, produit, 3D, RDV...)
│   │   ├── admin/            # Back-office protégé
│   │   └── api/              # Endpoints REST JSON (ApiResponse<T>)
│   ├── components/
│   │   ├── layout/           # Header, Footer, Navigation, Bannières
│   │   ├── ui/               # Primitives design system
│   │   ├── store/            # Cartes produit, filtres, panier, favoris
│   │   ├── three/            # Scène R3F, modèles procéduraux, chargeur GLB, PBR
│   │   └── admin/            # Tableaux, formulaires CRUD, upload médias/3D
│   ├── lib/
│   │   ├── config.ts         # Helpers env sûrs (client/serveur)
│   │   ├── constants.ts      # Routes, labels FR, devises, limites upload
│   │   ├── utils.ts          # cn, formatPrice, slugify, generateReference...
│   │   ├── repositories/     # Interface Repository + implémentations Supabase / démo
│   │   ├── supabase/         # Clients SSR / browser / admin (server-only)
│   │   ├── auth/             # Vérification session admin (Supabase / démo)
│   │   ├── payments/         # Adaptateur extensible (WhatsApp, COD, carte, mobile money)
│   │   └── three/            # Presets PBR par FabricType, configs caméra
│   ├── hooks/                # Hooks client (cart, wishlist, currency, media query)
│   ├── data/                 # Seed démonstration strictement typé
│   └── types/
│       └── index.ts          # Contrat de types partagé unique
├── next.config.ts
└── tsconfig.json
```

---

## 3. Architecture Frontend

- **Server Components par défaut** pour le SEO, la vitesse initiale et la réduction du bundle JavaScript client.
- **Client Components ciblés** (`"use client"`) uniquement pour :
  - le visualiseur 3D WebGL,
  - les interactions catalogue (filtres dynamiques, sélecteur couleur/taille),
  - le panier et la liste de favoris persistés dans `localStorage` (`STORAGE_KEYS`),
  - les formulaires interactifs et le back-office admin.
- **Stratégie de rendu & Next.js 16** :
  - `next.config.ts` active `images` (AVIF/WebP), `transpilePackages: ["three"]` et les headers HTTP de sécurité.
  - Les routes héritant de `cacheComponents: true` et `partialPrefetching: true` doivent isoler les accès dynamiques (`cookies()`, `headers()`, requêtes temps réel) dans des frontières `<Suspense>` adaptées.
- **Accessibilité & Responsive** : approche *mobile-first*, contrastes WCAG AA, navigation clavier complète, support `prefers-reduced-motion` et fallback 2D élégant si WebGL est indisponible.

---

## 4. Moteur 3D Modulaire (`src/components/three` & `src/lib/three`)

Le moteur 3D est conçu pour fonctionner immédiatement même sans fichiers `.glb` externes :

- **Double mode de rendu** :
  1. **GLB/GLTF réel** (`model3d.isProceduralDemo === false`) : chargé dynamiquement avec `useGLTF`, normalisé (échelle, `yOffset`, centrage) et teinté dynamiquement selon le `ProductColor` actif.
  2. **Silhouettes procédurales démo** (`model3d.isProceduralDemo === true`) : géométries Three.js dédiées aux 8 valeurs de `GarmentSilhouette` (`coat`, `denim_jacket`, `leather_jacket`, `shirt`, `sweater`, `trousers`, `tshirt`, `dress`).
- **Moteur PBR par matière (`FabricType`)** :
  - `cotton`, `denim`, `leather`, `wool`, `polyester`, `linen`, `silk`, `cashmere` disposent chacune de paramètres physiques dédiés (`roughness`, `metalness`, `sheen`, `sheenRoughness`, `clearcoat`, normal/bump procéduraux générés via `CanvasTexture`).
- **Caméra & Éclairage studio** :
  - Cadrage piloté par `cameraTarget` et `cameraDistance` issus de `Product3DModel`.
  - Éclairage trois points + environnement neutre doux + ombres de contact légères.
- **Isolation & Performance** :
  - Chargement paresseux via `next/dynamic` (`ssr: false`) afin de ne jamais bloquer le LCP des pages éditoriales.
  - `ErrorBoundary` React + gestion de la perte de contexte WebGL (`webglcontextlost`) avec bascule vers la galerie photo HD.
  - Nettoyage explicite des géométries, matériaux et textures au démontage (`dispose()`).

---

## 5. Couche Repository (Supabase & Repli Démo)

Le principe directeur est l'absence totale d'appel SQL ou de lecture directe du seed dans les pages/composants. Tout transite par une façade repository qui retourne également la métadonnée `DataSourceInfo` (`source: "supabase" | "demo"`, `warning?: string`).

```mermaid
flowchart LR
  Caller["Page RSC / API Route"] --> Facade["Repository Facade"]
  Facade --> Check{"isSupabaseConfigured() ?"}
  Check -->|"Oui"| SupaRepo["SupabaseRepository"]
  Check -->|"Non"| DemoRepo["DemoRepository"]
  SupaRepo -->|"Erreur config / table absente"| Fallback["Repli contrôlé + warning"]
  SupaRepo --> Out["{ data, meta: { source: 'supabase' } }"]
  DemoRepo --> OutDemo["{ data, meta: { source: 'demo' } }"]
  Fallback --> OutDemo
```

- **Entités couvertes** : `Category`, `Collection`, `Product` (+ `ProductImage`, `Product3DModel`, `ProductColor`, `ProductSize`, `ProductVariant`), `Order` (+ `OrderItem`), `Appointment`, `ContactMessage`, `StoreSettings`.
- **Storage Supabase** : 3 buckets dédiés définis dans `STORAGE_BUCKETS` (`product-images`, `product-models`, `brand-assets`) avec validation stricte côté serveur des MIME types, extensions et tailles (`UPLOAD_LIMITS`).
- **Visibilité transparente** : lorsque `source === "demo"` et `StoreSettings.demoModeBanner === true`, l'interface peut afficher un bandeau discret signalant le mode démonstration.

---

## 6. Sécurité

- **Zéro secret côté client** : `src/lib/config.ts` n'expose que des variables `NEXT_PUBLIC_*` validées et des messages non sensibles. La clé `SUPABASE_SERVICE_ROLE_KEY` et les secrets de session restent exclusivement dans des modules serveur (`import "server-only"`).
- **Contrôle d'accès Admin** :
  - Vérification systématique de la session (`AdminSession`) dans chaque route `/api/*` mutatrice réservée à l'administration (`POST/PATCH/DELETE` produits, statuts commandes/RDV, messages, paramètres, uploads).
  - En mode Supabase : Auth Supabase + policies **Row Level Security (RLS)** (lecture publique limitée aux produits actifs, catégories, collections et paramètres publics ; écriture réservée aux admins authentifiés).
  - En mode démo : cookie `HttpOnly`, `SameSite=Lax`, `Secure` en production, signé côté serveur.
- **Validation des entrées** : vérification stricte des schémas côté serveur (prix recalculés depuis le catalogue serveur lors de la création de commande — jamais de confiance au prix envoyé par le client).
- **En-têtes HTTP** (`next.config.ts`) : `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`.
- **Uploads sécurisés** : filtrage MIME + extension + limite de poids (`8 Mo` images, `30 Mo` modèles 3D), renommage UUID côté serveur, interdiction de path traversal.

---

## 7. Architecture de Paiement Extensible

Les commandes fonctionnent immédiatement via **WhatsApp** (`whatsappUrl` généré avec récapitulatif et référence `W229-CMD-...`) et **paiement à la livraison** (`cash_on_delivery`).

Le contrat `PaymentMethod` prévoit déjà l'ajout sans refonte de :
- `mobile_money` (ex. Orange Money, Wave, MTN MoMo)
- `card` (ex. Stripe, Paystack, CinetPay)
- `bank_transfer`

Chaque prestataire futur s'intègre via une interface commune (`createCheckout`, `verifyWebhook`, `mapStatus`) qui met à jour `Order.paymentStatus` et `Order.status` de façon idempotente.

---

## 8. Performance

- **Bundle maîtrisé** : Three.js/R3F isolé en chunk asynchrone chargé uniquement sur `/atelier-3d` et dans le module 3D de `/produit/[slug]`.
- **Images optimisées** : `next/image` en AVIF/WebP avec `sizes` adaptés et priorité LCP sur le hero.
- **Moteur 3D fluide** : DPR plafonné (`[1, 2]`), textures procédurales mises en cache par `FabricType`, géométries propres et désactivation des boucles coûteuses hors champ.
- **Données & Requêtes** : pagination standardisée (`PAGINATION`), filtrage serveur côté Supabase, index SQL sur `slug`, `category_id`, `is_active`, `is_featured`, `status`.
- **Typographie & Layout** : `next/font`, ratios d'aspect explicites pour éviter tout *Cumulative Layout Shift* (CLS).

---

## 9. Workflow Multi-Agents

Le projet est découpé en responsabilités cloisonnées afin d'éviter les conflits de fichiers :

| Agent | Périmètre principal | Fichiers clés |
| --- | --- | --- |
| **Agent 1 — Architecte Logiciel** | Documentation, types partagés, constantes, config, utilitaires, `next.config.ts` | `docs/*`, `src/types/index.ts`, `src/lib/{constants,config,utils}.ts`, `next.config.ts` |
| **Agent 2 — Backend & Supabase** | Schéma SQL/RLS, repositories Supabase/démo, auth admin, routes API, uploads, WhatsApp | `supabase/*`, `src/lib/{repositories,supabase,auth,payments}/*`, `src/data/*`, `src/app/api/*` |
| **Agent 3 — Moteur 3D** | Scène R3F, modèles procéduraux (8 silhouettes), shaders/matériaux PBR (8 tissus), chargeur GLB | `src/components/three/*`, `src/lib/three/*` |
| **Agent 4 — Design System & Vitrine** | Tailwind v4 theme, layout global, pages vitrine, catalogue, fiche produit, panier, favoris, RDV, contact | `src/app/globals.css`, `src/app/layout.tsx`, `src/app/(store)/*`, `src/components/{layout,ui,store}/*`, `src/hooks/*` |
| **Agent 5 — Administration & QA** | Back-office `/admin/*`, formulaires CRUD, upload 3D/images, audit lint/typecheck/build | `src/app/admin/*`, `src/components/admin/*` |

**Règle d'or** : seul l'Agent 1 modifie le contrat `src/types/index.ts` et les fichiers fondations. Toute évolution de contrat est communiquée explicitement avant implémentation aval.
