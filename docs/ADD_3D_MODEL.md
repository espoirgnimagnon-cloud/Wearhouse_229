# Ajouter ou remplacer un modèle 3D (`.glb` / `.gltf`)

Ce guide décrit la procédure officielle pour intégrer de véritables vêtements 3D (issus de **CLO3D**, **Marvelous Designer**, **Blender** ou d'un scan photogrammétrique retopologisé) dans le moteur WebGL/Three.js de **WEARHOUSE_229**.

---

## 1. Formats acceptés & poids cible

| Critère | Recommandation | Maximum toléré |
| --- | --- | --- |
| Format | **glTF 2.0 binaire (`.glb`)** | `.gltf` (avec buffers embarqués) |
| Poids du fichier | **0,4 – 2,5 Mo** | **5 Mo** (performance mobile) |
| Polygones (triangles) | **15 000 – 45 000 tris** | 80 000 tris |
| Textures intégrées | 1024×1024 ou 2048×2048 max (WebP/JPEG) | 4096×4096 (déconseillé) |
| Échelle | **1 unité = 1 mètre** | Centré en `X = 0`, `Z = 0`, base posée à `Y = 0` |
| Orientation | Face avant vers **`+Z`** | Axe vertical **`+Y`** |

> **Note sur les modèles de démonstration :** Les 8 fichiers présents dans `public/models/` (`manteau-laine.glb`, `veste-denim.glb`, `blouson-cuir.glb`, `chemise-lin.glb`, `pull-merinos.glb`, `pantalon-laine.glb`, `tshirt-coton.glb`, `robe-drapee.glb`) sont des géométries procédurales haute-couture binaires glTF 2.0 marquées `isProceduralDemo: true`. Dès que vous les remplacez par un export atelier, passez `isProceduralDemo` à `false` pour afficher le badge **"Modèle 3D studio (.glb)"**.

---

## 2. Convention de nommage des meshes / matériaux

Le moteur (`src/components/three/GarmentModel.tsx`) inspecte automatiquement le nom de chaque mesh, de son parent et de son matériau afin d'appliquer les textures PBR procédurales (`normalMap`, `roughnessMap`, `aoMap`, `sheen`) et le changement de couleur en temps réel **uniquement sur les zones textiles**, tout en préservant l'aspect métallique des boutons et zips :

| Nom de mesh ou matériau | Comportement dans le moteur 3D |
| --- | --- |
| `fabric_main` (ou `fabric_*`) | Tissu principal — reçoit la couleur produit (`colorHex`) et la matière PBR (`wool`, `denim`, `leather`, `linen`, `cotton`, `silk`, `cashmere`, `polyester`). |
| `fabric_lining` | Doublure intérieure — reçoit la même trame textile avec une teinte subtilement assombrie et un satiné plus doux. |
| `collar_trim` | Col, revers, bord-côtes, poignets, ceinture ou surpiqûres contrastées — reçoit le grain PBR textile avec une nuance légèrement soutenue. |
| `hardware_buttons` | Boutons (corne, nacre, laiton) — **jamais recolorés** par la palette tissu ; conservent leurs propriétés métal/rugosité d'origine avec reflets environnementaux accrus. |
| `hardware_zip` | Fermetures éclair, curseurs, boucles, pressions — **jamais recolorés** ; rendu métallique brossé conservé. |

---

## 3. Coordonnées UV (`TEXCOORD_0`) & normales

- **UV obligatoires (`TEXCOORD_0`)** : toutes les pièces textiles doivent posséder des UV propres, dépliées à échelle constante (en mètres) et non chevauchantes pour un tissage homogène sans étirement.
- **Normales lisses** : appliquez *Shade Smooth* / *Auto Smooth* avant l'export et vérifiez qu'aucune face n'est inversée (`Face Orientation` bleue dans Blender).
- **Épaisseur textile** : privilégiez des géométries avec une fine épaisseur (ou une coque doublure interne) aux ouvertures (col, ourlet, poignets).

---

## 4. Export depuis CLO3D / Marvelous Designer

1. Finalisez la simulation en haute résolution puis effectuez un **Remesh** ou exportez une version basse densité (~20–35k triangles).
2. `File → Export → glTF 2.0 (.glb)` :
   - Échelle : **mètres (`m`)** (`Scale: 0.001` si votre scène est en mm).
   - **Thick** activé pour donner du relief aux coutures et ourlets.
   - **Single Object** désactivé afin de conserver la séparation `fabric_main`, `fabric_lining`, `collar_trim`, `hardware_buttons`, `hardware_zip`.
   - **Diffuse / Normal / Roughness** intégrés si vous n'utilisez pas nos textures procédurales.
3. Vérifiez le centrage dans Blender avant mise en ligne (étape suivante).

---

## 5. Nettoyage et export depuis Blender

1. Importez le fichier dans Blender (`File → Import`).
2. Renommez les objets et matériaux selon la convention ci-dessus (`fabric_main`, `hardware_buttons`, etc.).
3. Centrez le vêtement : `Object → Set Origin → Geometry to Origin`, placez le bas du vêtement exactement à `Z = 0` (axe vertical Blender), puis `Ctrl + A → Apply All Transforms`.
4. Optimisez le maillage avec le modificateur **Decimate** si vous dépassez 45 000 triangles.
5. `File → Export → glTF 2.0 (.glb)` :
   - Format : **glTF Binary (`.glb`)**
   - Transform : **`+Y Up` activé**
   - Geometry : **Apply Modifiers**, **UVs**, **Normals** activés.
   - Compression : optionnelle (voir section 6).

---

## 6. Optimisation Draco / Meshopt (< 5 Mo)

Pour réduire drastiquement le temps de téléchargement sur réseau mobile 4G, utilisez `gltf-transform` :

```bash
# Compression Meshopt + redimensionnement textures 1024px WebP
npx @gltf-transform/cli optimize entree.glb public/models/mon-manteau.glb \
  --compress meshopt \
  --texture-compress webp \
  --texture-size 1024
```

Ou avec **Draco** :

```bash
npx @gltf-transform/cli draco entree.glb public/models/mon-manteau.glb
```

Vérifiez toujours le résultat dans [gltf-viewer.donmccurdy.com](https://gltf-viewer.donmccurdy.com) (poids, orientation, normales, animations et nœuds).

---

## 7. Intégrer le fichier dans WEARHOUSE_229

1. Déposez le fichier optimisé dans `public/models/nom-de-la-piece.glb` (ou téléversez-le via l'espace **Admin → Produits** vers Supabase Storage `product-models`).
2. Mettez à jour l'objet `model3d` du produit :

```ts
model3d: {
  id: "m3d-manteau-atelier",
  productId: "prod-manteau-atelier",
  glbUrl: "/models/nom-de-la-piece.glb",
  format: "glb",
  isProceduralDemo: false, // Affiche "Modèle 3D studio (.glb)"
  label: "Manteau Atelier — Export CLO3D",
  fabricType: "wool",
  defaultColorHex: "#8C6F56",
  scale: 1,
  yOffset: 0,
}
```

3. Testez les 5 vues caméra (`Face`, `Dos`, `Profil`, `Détail`, `Reset`), le basculement de couleurs en temps réel, le mode plein écran mobile et le thème studio clair/sombre.

---

## 8. Régénérer les 8 modèles démo procéduraux

Pour régénérer les 8 silhouettes `.glb` procédurales sans Blender ni navigateur :

```bash
node scripts/generate-garments-glb.mjs
```

Les fichiers sont écrits et validés automatiquement dans `public/models/`.
