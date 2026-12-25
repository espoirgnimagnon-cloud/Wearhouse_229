# WEARHOUSE_229 — Boutique de mode 3D immersive

Application e-commerce éditoriale et vitrine 3D conçue avec **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Three.js** et **Supabase** (avec mode démonstration local autonome prêt à l’emploi).

> **Note importante** : les produits, coordonnées, tarifs, stocks et modèles `.glb` procéduraux livrés dans ce dépôt sont des **contenus de démonstration** modifiables. Consultez [`docs/OWNER_CHECKLIST.md`](docs/OWNER_CHECKLIST.md) avant toute mise en ligne.

---

## Sommaire

1. [Présentation](#présentation)
2. [Architecture du projet](#architecture-du-projet)
3. [Installation & lancement local](#installation--lancement-local)
4. [Configuration Supabase](#configuration-supabase)
5. [Déploiement sur Vercel](#déploiement-sur-vercel)
6. [Ajouter des vêtements et des modèles 3D](#ajouter-des-vêtements-et-des-modèles-3d)
7. [SEO & données structurées](#seo--données-structurées)
8. [Checklist qualité](#checklist-qualité)

---

## Présentation

- **Catalogue éditorial complet** : 18 pièces de démonstration (`W229-001` à `W229-018`), 6 catégories et 4 collections, avec variantes taille/couleur, codes hexadécimaux fidèles, compositions textiles authentiques et conseils d’entretien.
- **Prévisualisation 3D interactive** : rotation libre, zoom, sélection de coloris en temps réel et repli propre vers la photographie éditoriale. Les modèles `.glb` fournis dans `public/models/` sont des prototypes procéduraux honnêtement identifiés comme tels (`isProceduralDemo: true`).
- **Parcours d’achat WhatsApp** : panier persistant, récapitulatif détaillé, calcul des montants et génération automatique du message de commande pré-rempli vers le numéro WhatsApp Business configuré.
- **Espace d’administration** : gestion du catalogue, des stocks, des commandes, des rendez-vous, des messages de contact et des paramètres de boutique (`/admin`).
- **SEO technique intégré** : métadonnées dynamiques Open Graph (aperçu Google, WhatsApp, Facebook) et Twitter Card, données structurées JSON-LD (`Organization`, `ClothingStore`, `Product`, `BreadcrumbList`), `sitemap.xml`, `robots.txt` et manifeste web.

---

## Architecture du projet

```text
WEARHOUSE_229/
├── docs/
│   └── OWNER_CHECKLIST.md      # Liste des éléments à personnaliser avant lancement
├── public/
│   ├── images/                 # Photographies éditoriales et packshots produits
│   └── models/                 # Modèles 3D .glb (prototypes procéduraux de démo)
└── src/
    ├── app/                    # Routes App Router, API, sitemap.ts, robots.ts, manifest.ts
    ├── components/             # Composants UI, boutique, visionneuse 3D et administration
    ├── data/
    │   └── catalog-seed.ts     # Catalogue de démonstration (18 produits, 6 catégories, 4 collections)
    ├── lib/
    │   ├── config.ts           # Helpers d'environnement sûrs client/serveur
    │   ├── constants.ts        # Constantes métier, labels français, routes et devises
    │   └── seo/
    │       ├── metadata.ts     # Builders Metadata (site, produit, collection)
    │       └── jsonld.ts       # Schémas Schema.org JSON-LD
    └── types/
        └── index.ts            # Contrat TypeScript partagé de l'application
```

Le projet fonctionne selon deux modes transparents :

- **Mode démonstration** (sans clés Supabase) : les données proviennent de `src/data/catalog-seed.ts`, ce qui permet de découvrir et tester toute la boutique immédiatement en local.
- **Mode persistant (Supabase)** : dès que les variables d’environnement Supabase sont configurées, le catalogue, les médias, les commandes, les rendez-vous et l’authentification admin s’appuient sur PostgreSQL et Supabase Storage.

---

## Installation & lancement local

### Prérequis

- **Node.js** 20 ou plus récent
- **npm** (ou pnpm / bun)

### Étapes

```bash
# 1. Installer les dépendances
npm install

# 2. Créer le fichier d'environnement local (si un exemple est présent)
# Renseigner au minimum NEXT_PUBLIC_SITE_URL=http://localhost:3000

# 3. Lancer le serveur de développement
npm run dev
```

L’application est ensuite accessible sur [http://localhost:3000](http://localhost:3000).

### Commandes utiles

| Commande | Description |
| :--- | :--- |
| `npm run dev` | Démarre le serveur de développement Next.js |
| `npm run build` | Compile l’application pour la production |
| `npm run start` | Lance la version compilée en local |
| `npm run lint` | Exécute ESLint sur le code source |
| `npx tsc --noEmit` | Vérifie la validité stricte TypeScript |

---

## Configuration Supabase

Pour activer la persistance en base de données, l’upload d’images/modèles 3D et l’authentification administrateur :

1. Créez un projet dans [Supabase](https://supabase.com/).
2. Appliquez le schéma SQL et les politiques **RLS (Row Level Security)** du projet (tables catalogue, variantes, commandes, rendez-vous, messages, paramètres boutique).
3. Créez les buckets Storage nécessaires :
   - `product-images` (lecture publique, écriture admin)
   - `product-models` (lecture publique, écriture admin)
   - `brand-assets` (lecture publique, écriture admin)
4. Ajoutez les variables dans `.env.local` (et dans les réglages Vercel) :

```env
NEXT_PUBLIC_SITE_URL=https://votre-domaine.fr
NEXT_PUBLIC_DEFAULT_CURRENCY=EUR

NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre_cle_anon_publique
SUPABASE_SERVICE_ROLE_KEY=votre_cle_service_role_secrete
```

> **Sécurité** : ne préfixez **jamais** `SUPABASE_SERVICE_ROLE_KEY` ni aucun secret par `NEXT_PUBLIC_`. Cette clé doit rester strictement côté serveur.

5. Amorcez éventuellement votre base avec les données de départ de `src/data/catalog-seed.ts` puis personnalisez-les depuis `/admin`.

---

## Déploiement sur Vercel

1. Poussez le dépôt sur GitHub, GitLab ou Bitbucket.
2. Importez le projet dans **Vercel** et vérifiez que le dossier racine est bien `WEARHOUSE_229`.
3. Configurez les variables d’environnement dans **Settings → Environment Variables** (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_DEFAULT_CURRENCY` et, si utilisé, les clés Supabase).
4. Lancez le déploiement. Les URL canoniques, `sitemap.xml`, `robots.txt` et les aperçus Open Graph s’alignent automatiquement sur `NEXT_PUBLIC_SITE_URL`.
5. Une fois le domaine personnalisé rattaché, soumettez `https://votre-domaine/sitemap.xml` dans **Google Search Console**.

---

## Ajouter des vêtements et des modèles 3D

### Via le mode démonstration (`src/data/catalog-seed.ts`)

1. Placez les photographies du vêtement dans `public/images/` (format WebP ou JPEG optimisé, ratio portrait `4:5` recommandé).
2. Ajoutez une entrée `SeedProductSpec` dans `PRODUCT_SPECS` avec :
   - un `slug` unique et un `sku` unique (ex. `W229-019`) ;
   - les coloris avec leurs noms français et codes hexadécimaux exacts ;
   - la composition textile authentique, l’origine et les consignes d’entretien ;
   - le chemin `glbUrl` vers un fichier `.glb` existant dans `public/models/`.

### Via l’espace d’administration (avec Supabase)

Connectez-vous à `/admin/produits/nouveau`, renseignez les informations éditoriales, importez vos photos haute définition ainsi que votre fichier `.glb`.

### Bonnes pratiques pour les fichiers `.glb`

Les 8 modèles actuellement présents dans `public/models/` sont des modèles procéduraux de démonstration :

- `/models/manteau-laine.glb`
- `/models/veste-denim.glb`
- `/models/blouson-cuir.glb`
- `/models/chemise-lin.glb`
- `/models/pull-merinos.glb`
- `/models/pantalon-laine.glb`
- `/models/tshirt-coton.glb`
- `/models/robe-drapee.glb`

Pour les remplacer par des scans 3D ou des exports CLO 3D / Marvelous Designer / Blender :

- **Poids** : viser moins de 3 à 5 Mo par modèle (compression Draco ou Meshopt recommandée).
- **Textures PBR** : cartes `1K` ou `2K` compressées en WebP/PNG (albedo, normal, roughness).
- **Orientation & échelle** : axe vertical `Y+`, pivot centré au sol/bassin, dimensions réalistes en mètres.
- **Honnêteté produit** : passez `isProceduralDemo` à `false` uniquement lorsque le fichier définitif correspondant exactement au vêtement photographié est en ligne.

---

## SEO & données structurées

- **`src/lib/seo/metadata.ts`** : génère les métadonnées globales (`buildSiteMetadata`), produits (`buildProductMetadata`) et collections (`buildCollectionMetadata`) avec titres canoniques, Open Graph (WhatsApp/Facebook) et Twitter Card.
- **`src/lib/seo/jsonld.ts`** : expose `buildOrganizationJsonLd`, `buildLocalBusinessJsonLd`, `buildProductJsonLd` et `buildBreadcrumbJsonLd`.
- **`src/app/sitemap.ts`** : référence les pages publiques statiques, toutes les collections actives et toutes les fiches produits actives.
- **`src/app/robots.ts`** : autorise l’exploration du catalogue et bloque `/admin` ainsi que `/api/`.
- **`src/app/manifest.ts`** : définit le manifeste Web App (nom, palette travertin/obsidienne, langue `fr`).

---

## Checklist qualité

Avant de considérer une version prête pour la production :

- [ ] `npx tsc --noEmit` passe sans erreur.
- [ ] `npm run lint` passe sans erreur bloquante.
- [ ] `npm run build` génère toutes les routes sans échec.
- [ ] Toutes les images référencées dans `catalog-seed.ts` existent dans `public/images/`.
- [ ] Tous les modèles `.glb` référencés existent dans `public/models/` et conservent un chargement fluide sur mobile.
- [ ] Le partage d’une fiche produit sur WhatsApp affiche bien la photo, le nom et le prix.
- [ ] L’ensemble des points de [`docs/OWNER_CHECKLIST.md`](docs/OWNER_CHECKLIST.md) est validé avec les vraies informations de la boutique.
