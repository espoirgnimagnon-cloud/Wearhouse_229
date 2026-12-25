# WEARHOUSE_229 — Système de Design & Charte Artistique

> Direction artistique numérique pour la boutique WEARHOUSE_229 et son studio 3D immersif.  
> Sobriété architecturale, respiration éditoriale, matières minérales et précision tactile.

---

## 1. Philosophie Visuelle

WEARHOUSE_229 repose sur quatre principes directeurs :

1. **Retenue lumineuse** — Aucun dégradé criard, aucune ombre portée lourde, aucune carte surchargée. La hiérarchie naît de l'espace blanc, du contraste typographique et de filets fins (`1px`).
2. **Matières minérales & organiques** — Un fond albâtre/lin chaud évoque le papier coton et le travertin mat ; le laiton brossé intervient avec parcimonie comme un poinçon d'atelier.
3. **L'objet au centre** — Les silhouettes photographiques et le studio 3D disposent d'un cadre galerie épuré, exempt de chrome superflu.
4. **Mouvement discret** — Des transitions courtes, amorties, ancrées dans la physique du papier lourd. Le paramètre système `prefers-reduced-motion` est honoré partout.

---

## 2. Palette Chromatique

### Surfaces & Fonds
| Token | CSS Variable | Hex | Usage |
| --- | --- | --- | --- |
| Albâtre (Lin chaud) | `--color-alabaster` | `#F6F4EF` | Fond principal de l'application |
| Crème | `--color-cream` | `#EFECE5` | Surfaces secondaires, cartes discrètes, tiroirs, champs |
| Studio Galerie | `--color-studio` | `#EAE6DE` | Arrière-plan du studio 3D (mode clair) |
| Studio Sombre | `--color-studio-dark` | `#171614` | Arrière-plan du studio 3D (mode nocturne / immersif) |
| Blanc Pur | `--color-ivory` | `#FCFAF6` | Highlights très subtils, fonds de modales ou badges |

### Encres & Bordures
| Token | CSS Variable | Hex | Usage |
| --- | --- | --- | --- |
| Obsidienne | `--color-obsidian` | `#141311` | Texte principal, titres, boutons primaires |
| Obsidienne Douce | `--color-obsidian-soft` | `#2B2926` | Survol des éléments obsidienne |
| Gris Taupe | `--color-taupe` | `#6B655D` | Texte secondaire, légendes, métadonnées |
| Taupe Clair | `--color-taupe-light` | `#8F887F` | Placeholders, étiquettes désactivées |
| Bordure Fine | `--color-border` | `#DED8CE` | Filets, séparateurs, contours de champs |
| Bordure Soutenue | `--color-border-strong` | `#C7BEB1` | Séparateurs actifs, bordures de boutons outline |

### Accent & Sémantique
| Token | CSS Variable | Hex | Usage |
| --- | --- | --- | --- |
| Laiton Brossé | `--color-brass` | `#9C7A4C` | Accent signature, états focus, badges limités, soulignements |
| Laiton Profond | `--color-brass-dark` | `#7E6038` | Survol de l'accent laiton |
| Laiton Pâle | `--color-brass-soft` | `#EFE7DA` | Fond très doux pour éléments sélectionnés / badges accent |
| Succès (Sauge) | `--color-success` | `#3F5D4B` | Stock disponible, confirmation |
| Alerte (Ocre) | `--color-warning` | `#9A6B2F` | Stock faible, précommande |
| Erreur (Terre) | `--color-danger` | `#8C3B32` | Validation d'erreur, suppression |
| WhatsApp Atelier | `--color-whatsapp` | `#2F5E48` | Action de conciergerie WhatsApp (sobre, harmonisée) |

### Règles de Contraste (WCAG AA)
- Texte principal `#141311` sur `#F6F4EF` → contraste **16.5:1** (AAA).
- Texte secondaire `#6B655D` sur `#F6F4EF` → contraste **5.3:1** (AA).
- Texte `#F6F4EF` sur `#141311` → contraste **16.5:1** (AAA).
- Laiton `#9C7A4C` : réservé aux bordures, icônes, filets, grands titres ou fonds avec texte `#FCFAF6`. Sur texte courant `<= 14px`, préférer `#7E6038` pour maintenir un contraste ≥ 4.8:1.

---

## 3. Typographie

Deux familles complémentaires chargées via `next/font/google` :

- **Serif éditoriale (`--font-serif`)** : *Cormorant Garamond* (poids `300`, `400`, `500`, `600`, normal & italique). Utilisée pour les titres, citations, numéros de chapitre, prix éditoriaux et le logotype.
- **Sans géométrique (`--font-sans`)** : *Inter* (poids `300`, `400`, `500`, `600`). Utilisée pour le corps de texte, la navigation, les contrôles d'interface, les labels et les tableaux.

### Échelle Typographique

| Rôle | Famille | Taille (mobile → desktop) | Interligne | Crénage | Classe utilitaire |
| --- | --- | --- | --- | --- | --- |
| Display / Hero | Cormorant Garamond | `clamp(2.75rem, 6vw, 5.25rem)` | `0.98` | `-0.02em` | `.mv-display` |
| Titre H1 | Cormorant Garamond | `clamp(2.25rem, 4.2vw, 3.75rem)` | `1.04` | `-0.015em` | `.mv-h1` |
| Titre H2 | Cormorant Garamond | `clamp(1.75rem, 3vw, 2.75rem)` | `1.1` | `-0.01em` | `.mv-h2` |
| Titre H3 | Cormorant Garamond | `clamp(1.375rem, 2vw, 1.875rem)` | `1.18` | `-0.005em` | `.mv-h3` |
| Chapô éditorial | Cormorant Garamond | `1.25rem → 1.5rem` | `1.45` | `0` | `.mv-lead` |
| Corps | Inter | `0.9375rem` (`15px`) | `1.65` | `0` | `.mv-body` |
| Corps compact | Inter | `0.8125rem` (`13px`) | `1.55` | `0.005em` | `.mv-body-sm` |
| Eyebrow / Surtitre | Inter | `0.6875rem` (`11px`) | `1.3` | `0.18em` | `.mv-eyebrow` |
| Micro-label | Inter | `0.625rem` (`10px`) | `1.2` | `0.16em` | `.mv-micro` |

### Chiffres Tabulaires
Toujours appliquer `tabular-nums` sur les prix, compteurs de stock, quantités de panier et dimensions 3D pour garantir un alignement vertical irréprochable.

---

## 4. Grille Éditoriale & Espacements

- **Conteneur principal** : `max-width: 1440px`, centré.
- **Marges latérales fluides** :
  - Mobile (`< 640px`) : `20px` (`px-5`)
  - Tablette (`640px – 1024px`) : `32px` (`md:px-8`)
  - Desktop (`>= 1024px`) : `48px` (`lg:px-12`)
  - Grand écran (`>= 1440px`) : `64px` (`2xl:px-16`)
- **Grille** : `4` colonnes sur mobile, `8` colonnes sur tablette, `12` colonnes sur desktop.
- **Gouttières** : `16px` sur mobile, `24px` sur tablette, `32px` sur desktop pour les sections éditoriales ; `16px–20px` sur les grilles catalogue denses.
- **Rythme vertical** :
  - Entre sections éditoriales : `py-20 lg:py-32`
  - Entre en-tête de section et contenu : `mb-10 lg:mb-16`
  - Filets de séparation : `border-t border-border` (toujours `1px`, jamais d'ombre)

---

## 5. Formes, Élévation & Bordures

- **Rayons** : géométrie architecturale nette.
  - Boutons, champs, modales, tiroirs, cartes : `0px` (sharp) par défaut ou `2px` maximum (`rounded-none` / `rounded-[2px]`).
  - Pastilles de couleur (swatches) et indicateurs de statut : `rounded-full`.
- **Élévation** :
  - Aucune ombre sur le flux éditorial.
  - Modales et tiroirs flottants : voile obsidienne translucide (`bg-obsidian/45 backdrop-blur-[3px]`) + très légère ombre diffuse (`shadow-[0_24px_60px_-20px_rgba(20,19,17,0.22)]`).
- **Focus visible** : anneau net `1px`–`2px` en laiton brossé (`focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-alabaster`).

---

## 6. Animation Sobre & Accessibilité Motrice

### Courbes & Durées
- **Courbe signature** : `cubic-bezier(0.22, 1, 0.36, 1)` (`--ease-wearhouse`) — départ décidé, atterrissage soyeux sans rebond.
- **Micro-interaction (hover, focus, couleur)** : `180ms–240ms`.
- **Apparition éditoriale (`MotionReveal`)** : `550ms–700ms`, déplacement vertical subtil (`14px` max), déclenchement unique (`once: true`, marge `-48px`).
- **Tiroirs & Modales** : ouverture `320ms–380ms`, fermeture `220ms–260ms`.

### Interdits
- Aucun effet bounce/elastic enfantin.
- Aucun parallax agressif perturbant la lecture.
- Aucun clignotement, shimmer criard ou pulsation continue.

### Respect de `prefers-reduced-motion`
- Globalement dans `globals.css` : désactivation des transitions et animations CSS longues, neutralisation du `scroll-behavior: smooth`.
- Dans `MotionReveal`, `Modal`, `Drawer` : utilisation systématique de `useReducedMotion()` de `framer-motion` pour afficher instantanément le contenu sans translation ni flou.

---

## 7. Principes Mobile-First & Ergonomie Tactile

1. **Cibles tactiles** : hauteur minimale `44px` pour tout bouton, champ ou contrôle critique sur mobile (variant `md`/`lg` ou padding suffisant).
2. **Safe areas** : prise en compte de `env(safe-area-inset-bottom)` sur les tiroirs et barres d'action collantes.
3. **Scroll fluide** : éviter les conteneurs `100vh` rigides ; privilégier `100dvh` pour les tiroirs, modales plein écran et le studio 3D.
4. **Navigation au pouce** : filtres et panier présentés dans des `Drawer` latéraux accessibles depuis le bord droit ou gauche, fermables par `Escape`, clic sur le voile ou bouton explicite.
5. **Performance 3D** : toujours fournir un état `Skeleton` minéral avant l'initialisation du canvas WebGL afin d'éviter tout saut de mise en page (CLS = 0).

---

## 8. Composants UI Fondamentaux (`src/components/ui`)

- `BrandLogo` — Monogramme architectural `W·229` + logotype `WEARHOUSE_229` (`dark`, `light`, `compact`).
- `Button` — Actions primaires et secondaires (`primary`, `secondary`, `ghost`, `accent`, `whatsapp`, `outline`, `danger`), tailles `sm | md | lg`, état `loading` accessible.
- `Badge` — Étiquettes fines (`default`, `new`, `limited`, `sale`, `demo3d`, `stock`, `status`).
- `Input`, `Textarea`, `Select` — Champs minimalistes avec labels, aide contextuelle, erreurs ARIA et focus laiton brossé.
- `Modal` — Boîte de dialogue accessible (`role="dialog"`, `aria-modal`, fermeture `Escape`, verrouillage du scroll, backdrop blur).
- `Drawer` — Tiroir latéral accessible pour panier et filtres mobiles (`left` / `right`, tailles `sm | md | lg`).
- `Skeleton` — Squelettes minéraux calmes (`ProductCardSkeleton`, `Studio3DSkeleton`, `ProductDetailSkeleton`).
- `MotionReveal` — Révélation éditoriale progressive compatible `useReducedMotion()`.
