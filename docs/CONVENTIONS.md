# Conventions de Code & Contrats — WEARHOUSE_229

Ce document définit les règles d'ingénierie obligatoires pour tous les agents et développeurs intervenant sur `WEARHOUSE_229`.

---

## 1. TypeScript strict

- `strict: true` est actif dans `tsconfig.json` et ne doit jamais être contourné.
- **Interdiction de `any`**, de `@ts-ignore` et des casts aveugles (`as unknown as ...`). Utiliser `unknown` puis affiner avec des *type guards* ou un validateur.
- Toujours utiliser `import type` pour les imports purement statiques :
  ```ts
  import type { Product, ApiResponse } from "@/types";
  ```
- Utiliser l'alias `@/*` pointant vers `./src/*` plutôt que des chemins relatifs profonds (`../../../`).
- Typage explicite des retours de toutes les fonctions utilitaires, hooks publics, repositories et handlers API.
- Exploiter les unions discriminées (`ApiResponse<T>`) pour un narrowing exhaustif sur `res.ok`.

---

## 2. Nommage

| Élément | Convention | Exemple |
| --- | --- | --- |
| Dossiers applicatifs / composants | `kebab-case` | `src/components/product-card/` |
| Fichiers composants React | `kebab-case.tsx` (ou `PascalCase.tsx` cohérent dans le module) | `product-card.tsx`, `garment-viewer.tsx` |
| Composants / Types / Interfaces | `PascalCase` | `ProductCard`, `Product3DModel` |
| Fonctions, hooks, variables | `camelCase` | `formatPrice`, `useCartStore` |
| Constantes globales | `UPPER_SNAKE_CASE` | `FABRIC_LABELS`, `UPLOAD_LIMITS` |
| Routes URL (pages) | Français en `kebab-case` | `/catalogue`, `/atelier-3d`, `/rendez-vous`, `/admin/produits` |
| Endpoints API | Anglais REST en `kebab-case` | `/api/products`, `/api/orders`, `/api/appointments` |
| Clés SQL (Postgres) | `snake_case` (mappées vers `camelCase` dans le repository) | `category_id`, `created_at` |
| Propriétés TypeScript | `camelCase` | `categoryId`, `createdAt` |

**Langue** :
- Identifiants de code (types, fonctions, API) en **anglais** clair.
- Textes visibles utilisateur, labels métier (`FABRIC_LABELS`, `ORDER_STATUS_LABELS`), documentation et commentaires clés en **français** soigné.

---

## 3. Structure & Responsabilités des Dossiers

- `src/types/index.ts` : **source unique de vérité** des types partagés. Ne pas redéclarer de types concurrents `Product`, `Order`, `Appointment` ou `StoreSettings` ailleurs.
- `src/lib/constants.ts` : constantes pures (routes, labels FR, devises, tailles, catégories par défaut, limites upload). Aucun effet de bord ni accès `window`.
- `src/lib/config.ts` : lecture sécurisée de l'environnement (`isSupabaseConfigured()`, `getSiteUrl()`, `getAdminDemoHint()`). Jamais de secret exposé côté client.
- `src/lib/utils.ts` : fonctions pures réutilisables (`cn()`, `formatPrice()`, `slugify()`, `generateReference()`, `clamp()`, `safeJsonParse()`, `isValidEmail()`).
- `src/components/three/` : logique R3F / Three.js isolée de la couche e-commerce (pas de fetch direct dans les meshes 3D).
- `src/lib/repositories/` : seule couche autorisée à communiquer avec Supabase ou le seed de démonstration.
- `src/app/api/` : validation des entrées, contrôle d'accès, appel au repository, retour JSON normalisé via `ApiResponse<T>`.

---

## 4. Contrat Inter-Modules

### 4.1 Réponses API (`ApiResponse<T>`)

Toutes les routes `/api/*` retournent systématiquement le format `ApiResponse<T>` :

```ts
// Succès
{
  ok: true,
  data: T,
  meta?: {
    source: "supabase" | "demo",
    warning?: string,
    count?: number,
    page?: number,
    pageSize?: number,
    totalPages?: number
  }
}

// Erreur
{
  ok: false,
  error: {
    code: string, // ex: "VALIDATION_ERROR", "UNAUTHORIZED", "NOT_FOUND", "INTERNAL_ERROR"
    message: string, // Message lisible en français
    details?: Record<string, string[]>
  },
  meta?: {
    source: "supabase" | "demo",
    warning?: string
  }
}
```

### 4.2 Contrat Produit & 3D

- Un `Product` est valide côté affichage même si `model3d` est absent (fallback galerie images).
- Si `model3d` est présent :
  - `isProceduralDemo: true` déclenche le rendu procédural piloté par `product.silhouette`, `model3d.fabricType` et `color.hex`.
  - `isProceduralDemo: false` charge `model3d.glbUrl` (`format: "glb" | "gltf"`).
  - Un `ProductColor.fabricOverride` surcharge localement `model3d.fabricType` si renseigné.
- `Product.totalStock` correspond toujours à la somme des `variants[i].stock`.

### 4.3 Contrat Prix & Devises

- Tous les montants sont stockés en nombres (`number`) sans symbole monétaire.
- Utiliser exclusivement `formatPrice(amount, currency, options)` pour l'affichage.
- Lors de la création d'une commande (`CreateOrderInput`), le client n'envoie **que** `{ productId, variantId, quantity }` : le serveur recalcule `unitPrice`, `subtotal`, `shippingFee` et `total` depuis la source de vérité.

### 4.4 Contrat Panier & Stockage local

- Utiliser les clés centralisées dans `STORAGE_KEYS`.
- Toujours parser le `localStorage` avec `safeJsonParse()` et vérifier que `window` est défini (SSR-safe).

---

## 5. Accessibilité (a11y) & Mobile-First

- **HTML sémantique** : `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`, hiérarchie unique `<h1>` → `<h2>` → `<h3>`.
- **Contraste** : minimum WCAG AA (`4.5:1` pour le texte courant, `3:1` pour les grands titres et contrôles UI).
- **Focus & Clavier** : états `:focus-visible` visibles et élégants, fermeture des modales/drawers avec `Escape`, navigation complète au clavier.
- **ARIA** : `aria-label` explicite sur les boutons icônes (panier, favoris, menu, contrôles caméra 3D), `aria-pressed` sur les sélecteurs couleur/taille, `aria-live="polite"` pour les notifications panier/formulaire.
- **Viewer 3D accessible** :
  - fournir des boutons accessibles de rotation/zoom/reset en complément de la souris/tactile,
  - décrire la pièce via `aria-label` / résumé textuel,
  - offrir un bouton de bascule vers la vue photo 2D.
- **Mobile-first & tactile** :
  - cibles tactiles minimales de `44×44 px`,
  - conception prioritaire à `375 px` sans débordement horizontal,
  - `touch-action` soigné autour du canvas 3D pour ne pas piéger le scroll mobile,
  - respect de `prefers-reduced-motion` (désactivation des auto-rotations et transitions lourdes).

---

## 6. Qualité & Vérifications Avant Clôture

Chaque lot de modifications doit respecter :
1. Aucune erreur TypeScript (`npx tsc --noEmit`).
2. Aucune erreur ESLint bloquante (`npm run lint`).
3. Aucun secret ou clé API privée commité ni exposé dans un composant `"use client"`.
4. Aucun fichier hors du périmètre assigné à l'agent n'est modifié.
5. Les imports `clsx` et `tailwind-merge` utilisés par `cn()` sont présents dans `package.json`.
