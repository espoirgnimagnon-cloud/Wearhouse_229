# Liste de personnalisation avant mise en ligne — WEARHOUSE_229

Ce document regroupe tous les éléments de démonstration présents dans le projet que vous devez remplacer ou vérifier avant l’ouverture officielle de la boutique.

> Les coordonnées, prix, stocks, photos et modèles 3D livrés avec le dépôt sont des contenus de démonstration destinés à illustrer le fonctionnement complet du site.

---

## 1. Identité de marque & coordonnées

- [ ] **Nom et signature** : modifier le nom de la boutique, la phrase d’accroche et le texte éditorial dans l’administration (`/admin/settings`) ou dans `src/data/catalog-seed.ts`.
- [ ] **Logo & icônes** : remplacer le monogramme, `src/app/favicon.ico`, et ajouter des icônes PNG `192×192` et `512×512` dans `public/icons/` (puis les déclarer dans `src/app/manifest.ts`).
- [ ] **Adresse physique** : remplacer l’adresse fictive de démonstration (`24 Rue de Turenne, 75004 Paris`) par votre véritable adresse (ou masquer l’adresse postale si la boutique vend uniquement en ligne).
- [ ] **Horaires d’ouverture** : renseigner les jours et horaires exacts de votre boutique ou atelier.
- [ ] **Email & téléphone** : remplacer `contact@wearhouse229.example` et le numéro de démonstration par vos coordonnées actives.
- [ ] **Réseaux sociaux** : renseigner vos vrais profils (Instagram, TikTok, Pinterest, etc.) afin qu’ils soient repris dans le pied de page et les données structurées SEO (`sameAs`).

## 2. Commande & paiement WhatsApp

- [ ] **Numéro WhatsApp Business** : remplacer `33600000000` par votre numéro réel au format international **sans `+`, sans espaces, sans zéros de préfixe** (ex. `33612345678` pour la France, `212612345678` pour le Maroc).
- [ ] **Test de bout en bout** : ajouter un article au panier, ouvrir le récapitulatif, déclencher l’envoi WhatsApp sur mobile et desktop, et vérifier que la référence de commande, les tailles, les couleurs et le sous-total s’affichent correctement.
- [ ] **Politique de règlement** : préciser dans le message d’accueil et les CGV les moyens de paiement acceptés après confirmation WhatsApp (lien de paiement sécurisé, virement, carte en boutique, paiement à la livraison, Stripe, CMI, etc.).
- [ ] **Livraison & retours** : définir les zones desservies, les délais indicatifs, le seuil de livraison offerte et la procédure d’échange/retour.

## 3. Domaine, SEO & partage social

- [ ] **Variable `NEXT_PUBLIC_SITE_URL`** : renseigner votre domaine de production exact (ex. `https://wearhouse-229.vercel.app`, sans slash final) dans Vercel et dans `.env.local`.
- [ ] **Image de partage (Open Graph / WhatsApp)** : vérifier que `/images/hero-editorial.jpg` (ou une image dédiée `1200×630` pixels) s’affiche bien lorsque vous partagez l’URL sur WhatsApp, Instagram, LinkedIn ou Facebook.
- [ ] **Google Search Console** : vérifier la propriété du domaine et soumettre `https://votre-domaine/sitemap.xml`.
- [ ] **Contrôle `robots.txt`** : vérifier que `/robots.txt` autorise bien l’indexation du catalogue tout en excluant `/admin` et `/api/`.
- [ ] **Données structurées** : tester une fiche produit et la page d’accueil avec le validateur de résultats enrichis de Google (Rich Results Test).

## 4. Base de données & sécurité (Supabase)

- [ ] **Projet Supabase** : créer un projet dédié et exécuter le schéma SQL + les politiques RLS (Row Level Security) fournis dans `supabase/`.
- [ ] **Variables d’environnement** : configurer `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (côté serveur uniquement — ne jamais préfixer par `NEXT_PUBLIC_`).
- [ ] **Compte administrateur** : créer un compte admin avec un mot de passe robuste (et idéalement la double authentification) et supprimer tout identifiant de démonstration.
- [ ] **Buckets Storage** : vérifier les droits de lecture publique pour les médias du catalogue (`products`, `models`) et les droits d’écriture restreints aux administrateurs authentifiés.
- [ ] **Sauvegardes** : vérifier la fréquence de sauvegarde automatique dans le tableau de bord Supabase.

## 5. Catalogue, prix & stocks

- [ ] **Produits réels** : remplacer les 18 pièces de démonstration (`W229-001` à `W229-018`) par votre véritable catalogue.
- [ ] **Références (SKU)** : vérifier l’unicité des codes SKU et des slugs produit.
- [ ] **Tarifs & devises** : contrôler les prix TTC, les éventuels prix barrés (`compareAtPrice`) et la devise affichée.
- [ ] **Variantes & stocks** : ajuster les tailles, couleurs (noms et codes hexadécimaux exacts) et quantités disponibles par variante.
- [ ] **Compositions & entretien** : faire relire chaque fiche textile (composition exacte en %, origine de fabrication, coupe, consignes de lavage) pour rester conforme aux obligations d’étiquetage.

## 6. Photographies & modèles 3D (`.glb`)

- [ ] **Photographies produits** : remplacer les visuels de démonstration dans `public/images/` (ou via Supabase Storage) par vos prises de vue haute définition. Format recommandé : WebP ou JPEG optimisé, ratio portrait `4:5` ou `3:4`, poids idéal < 350 Ko par photo.
- [ ] **Modèles 3D finaux** : les fichiers présents dans `public/models/` sont des **modèles procéduraux de démonstration**. Remplacez-les par vos modèles `.glb` définitifs (issus d’un scan 3D photogrammétrique, de CLO 3D, Marvelous Designer ou Blender) en veillant à :
  - un poids cible inférieur à 3–5 Mo (compression Draco ou Meshopt recommandée) ;
  - des textures PBR optimisées (`1K` ou `2K` au format WebP/PNG) ;
  - un pivot centré et une échelle homogène en mètres (hauteur réaliste du vêtement) ;
  - un retrait de la mention « modèle de démonstration » (`isProceduralDemo: false`) uniquement une fois le vrai fichier en place.
- [ ] **Textes alternatifs (`alt`)** : vérifier que chaque image produit et collection possède une description concise et fidèle.

## 7. Mentions légales & conformité

- [ ] **Mentions légales** : raison sociale, forme juridique, capital social, numéro RCS / SIRET, directeur de publication, coordonnées de l’hébergeur (Vercel Inc. ou autre).
- [ ] **CGV (Conditions Générales de Vente)** : droit de rétractation légal, modalités de paiement, livraison, garanties légales, médiateur de la consommation.
- [ ] **Politique de confidentialité (RGPD)** : données collectées (panier local, commande WhatsApp, contact), durée de conservation, droits d’accès/suppression, contact DPO.
- [ ] **Bandeau cookies / mesure d’audience** : si vous ajoutez un outil d’analyse nécessitant des cookies non essentiels, mettre en place un recueil de consentement conforme. (Les solutions sans cookies comme Plausible ou Vercel Web Analytics simplifient cette étape.)

## 8. Recette finale avant lancement

- [ ] Tester le site sur un vrai smartphone (iOS Safari et Android Chrome), notamment la fluidité de la visionneuse 3D et le repli image si WebGL est lent.
- [ ] Vérifier les liens internes, le menu mobile, la recherche et les filtres du catalogue.
- [ ] Vérifier que les pages d’erreur (`404`) et les états vides (panier vide, aucun résultat de recherche) s’affichent proprement.
- [ ] Vérifier les performances (Lighthouse mobile : Performance, Accessibilité, Bonnes pratiques, SEO).
- [ ] Désactiver ou retirer les éventuelles bannières indiquant un environnement de démonstration une fois toutes les cases ci-dessus validées.
