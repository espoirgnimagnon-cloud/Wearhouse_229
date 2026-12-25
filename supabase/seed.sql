-- =============================================================================
-- WEARHOUSE_229 — Données initiales idempotentes (ON CONFLICT DO NOTHING)
-- Aucun secret ni mot de passe admin n'est stocké ici.
-- Pour promouvoir un utilisateur Supabase en admin :
--   UPDATE public.profiles SET role = 'admin' WHERE email = 'votre@email.com';
-- =============================================================================

-- Paramètres de boutique (singleton)
insert into public.store_settings (
  id, name, tagline, logo_url, whatsapp_number, email, phone,
  address, city, country, opening_hours, socials,
  hero_title, hero_subtitle, hero_image_url, maps_embed_url,
  currency, currency_symbol, demo_mode_banner
)
values (
  'default',
  'WEARHOUSE_229',
  'Tailoring sculptural & matières nobles',
  '/images/hero-editorial.jpg',
  '+33600000000',
  'contact@wearhouse229.example',
  '+33 1 42 68 00 00',
  '24 Rue de Turenne',
  'Paris',
  'France',
  '[
    {"days": "Lundi – Vendredi", "hours": "10:00 – 19:00"},
    {"days": "Samedi", "hours": "11:00 – 19:30"},
    {"days": "Dimanche", "hours": "Sur rendez-vous privé"}
  ]'::jsonb,
  '{
    "instagram": "https://instagram.com/wearhouse_229",
    "pinterest": "https://pinterest.com/wearhouse_229"
  }'::jsonb,
  'WEARHOUSE_229',
  'Silhouettes architecturales, matières naturelles et essayage en 3D interactive.',
  '/images/hero-editorial.jpg',
  '',
  'EUR',
  '€',
  false
)
on conflict (id) do nothing;

-- Catégories
insert into public.categories (id, slug, name, description, sort_order, is_active)
values
  ('10000000-0000-4000-8000-000000000001', 'manteaux', 'Manteaux & Vestes', 'Silhouettes structurées en laine vierge, cuir pleine fleur et denim selvedge.', 1, true),
  ('10000000-0000-4000-8000-000000000002', 'chemises', 'Chemises & Maille', 'Popeline de coton longue fibre, lin lavé et cachemire double fil.', 2, true),
  ('10000000-0000-4000-8000-000000000003', 'pantalons', 'Pantalons', 'Coupes tailleur fluides, pinces nettes et tombé sculptural.', 3, true),
  ('10000000-0000-4000-8000-000000000004', 'robes', 'Robes', 'Lignes épurées du jour au soir, travaillées en drapé architectural.', 4, true),
  ('10000000-0000-4000-8000-000000000005', 'essentiels', 'Essentiels', 'Pièces fondatrices du vestiaire permanent.', 5, true)
on conflict (slug) do nothing;

-- Collections
insert into public.collections (id, slug, name, season, description, hero_image_url, is_featured, is_active, sort_order)
values
  ('20000000-0000-4000-8000-000000000001', 'nocturne', 'Nocturne', 'Automne–Hiver 2026', 'Laines sombres, cuirs mats et lignes affûtées pour la nuit urbaine.', '/images/collection-nocturne.jpg', true, true, 1),
  ('20000000-0000-4000-8000-000000000002', 'atelier-denim', 'Atelier Denim', 'Capsule Permanente', 'Toiles selvedge japonaises et surpiqûres ton sur ton.', '/images/collection-atelier-denim.jpg', true, true, 2),
  ('20000000-0000-4000-8000-000000000003', 'matieres-brutes', 'Matières Brutes', 'Printemps–Été 2026', 'Lin lavé, coton organique épais et tonalités minérales.', '/images/collection-matieres-brutes.jpg', true, true, 3),
  ('20000000-0000-4000-8000-000000000004', 'silhouette', 'Silhouette', 'Signature WEARHOUSE_229', 'Les coupes iconiques de la boutique pensées pour durer.', '/images/collection-silhouette.jpg', true, true, 4)
on conflict (slug) do nothing;

-- Produits de démonstration (alignés sur les visuels dans public/images)
insert into public.products (
  id, slug, sku, name, short_description, description,
  price, compare_at_price, currency, category_id,
  fabric_type, composition, care_instructions, origin, fit, silhouette, badge,
  colors, sizes, is_featured, is_new, is_active
)
values
  (
    '30000000-0000-4000-8000-000000000001',
    'manteau-solstice-camel',
    'W229-MNT-001',
    'Manteau Solstice Camel',
    'Manteau croisé long en drap de laine vierge double face.',
    'Taillé dans un drap de laine vierge double face italien de 560 g/m², le manteau Solstice structure la silhouette avec une épaule douce et un revers généreux. Coutures gansées main à l''intérieur.',
    680.00,
    null,
    'EUR',
    '10000000-0000-4000-8000-000000000001',
    'wool',
    '100% laine vierge peignée',
    array['Nettoyage à sec délicat', 'Repassage doux sur l''envers', 'Ranger sur cintre large'],
    'Atelier Paris',
    'tailored',
    'coat',
    'icone',
    '[
      {"id": "camel", "name": "Camel", "slug": "camel", "hex": "#A67C52", "isDefault": true},
      {"id": "obsidienne", "name": "Obsidienne", "slug": "obsidienne", "hex": "#1B1B1D"},
      {"id": "ardoise", "name": "Ardoise", "slug": "ardoise", "hex": "#4B5056"}
    ]'::jsonb,
    '[
      {"id": "size-s", "code": "S", "label": "Small", "sortOrder": 1},
      {"id": "size-m", "code": "M", "label": "Medium", "sortOrder": 2},
      {"id": "size-l", "code": "L", "label": "Large", "sortOrder": 3},
      {"id": "size-xl", "code": "XL", "label": "Extra Large", "sortOrder": 4}
    ]'::jsonb,
    true,
    false,
    true
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    'veste-atelier-selvedge',
    'W229-DNM-002',
    'Veste Atelier Selvedge',
    'Veste architecturale en denim brut japonais 14 oz.',
    'Confectionnée dans une toile selvedge tissée sur métier navette à Okayama, la veste Atelier se patine au fil du temps. Boutons mats en métal brossé et surpiqûres ton sur ton.',
    340.00,
    null,
    'EUR',
    '10000000-0000-4000-8000-000000000001',
    'denim',
    '100% coton selvedge 14 oz',
    array['Lavage à froid sur l''envers', 'Séchage à plat à l''ombre'],
    'Tissage Okayama / Montage Lisbonne',
    'regular',
    'denim_jacket',
    'nouveau',
    '[
      {"id": "indigo-brut", "name": "Indigo Brut", "slug": "indigo-brut", "hex": "#2A384D", "isDefault": true},
      {"id": "charbon", "name": "Charbon", "slug": "charbon", "hex": "#2D2E30"}
    ]'::jsonb,
    '[
      {"id": "size-s", "code": "S", "label": "Small", "sortOrder": 1},
      {"id": "size-m", "code": "M", "label": "Medium", "sortOrder": 2},
      {"id": "size-l", "code": "L", "label": "Large", "sortOrder": 3}
    ]'::jsonb,
    true,
    true,
    true
  ),
  (
    '30000000-0000-4000-8000-000000000003',
    'blouson-nocturne-cuir',
    'W229-CUR-003',
    'Blouson Nocturne Cuir',
    'Blouson épuré en cuir d''agneau pleine fleur tannage végétal.',
    'Doté d''un col montant minimaliste et d''une coupe nette, ce blouson utilise un cuir d''agneau pleine fleur à la main souple et au fini semi-mat.',
    920.00,
    null,
    'EUR',
    '10000000-0000-4000-8000-000000000001',
    'leather',
    '100% cuir d''agneau pleine fleur, doublure viscose',
    array['Entretien par spécialiste cuir', 'Protéger de l''humidité prolongée'],
    'Atelier Milan',
    'slim',
    'leather_jacket',
    'edition_limitee',
    '[
      {"id": "noir-mat", "name": "Noir Mat", "slug": "noir-mat", "hex": "#161618", "isDefault": true},
      {"id": "expresso", "name": "Expresso", "slug": "expresso", "hex": "#3B2B23"}
    ]'::jsonb,
    '[
      {"id": "size-s", "code": "S", "label": "Small", "sortOrder": 1},
      {"id": "size-m", "code": "M", "label": "Medium", "sortOrder": 2},
      {"id": "size-l", "code": "L", "label": "Large", "sortOrder": 3},
      {"id": "size-xl", "code": "XL", "label": "Extra Large", "sortOrder": 4}
    ]'::jsonb,
    true,
    true,
    true
  ),
  (
    '30000000-0000-4000-8000-000000000004',
    'chemise-lin-epure',
    'W229-CHM-004',
    'Chemise Lin Épure',
    'Chemise fluide en lin européen lavé à col officier discret.',
    'Tissée en Flandre puis prélavée pour un tomber naturel dès le premier porté, la chemise Épure associe respirabilité estivale et finitions tailleur en nacre véritable.',
    185.00,
    null,
    'EUR',
    '10000000-0000-4000-8000-000000000002',
    'linen',
    '100% lin européen certifié',
    array['Lavage doux 30°C', 'Repassage vapeur sur tissu humide'],
    'Atelier Porto',
    'relaxed',
    'shirt',
    'nouveau',
    '[
      {"id": "ecru", "name": "Écru", "slug": "ecru", "hex": "#EDE6DA", "isDefault": true},
      {"id": "sable", "name": "Sable", "slug": "sable", "hex": "#C8B8A2"}
    ]'::jsonb,
    '[
      {"id": "size-xs", "code": "XS", "label": "Extra Small", "sortOrder": 1},
      {"id": "size-s", "code": "S", "label": "Small", "sortOrder": 2},
      {"id": "size-m", "code": "M", "label": "Medium", "sortOrder": 3},
      {"id": "size-l", "code": "L", "label": "Large", "sortOrder": 4}
    ]'::jsonb,
    true,
    true,
    true
  ),
  (
    '30000000-0000-4000-8000-000000000005',
    'pull-merinos-architecture',
    'W229-MLL-005',
    'Pull Mérinos Architecture',
    'Maille dense en laine mérinos extra-fine côtes anglaises.',
    'Tricoté sans couture superflue en laine mérinos extra-fine d''origine responsable, ce pull offre une tenue structurée et une chaleur légère.',
    260.00,
    null,
    'EUR',
    '10000000-0000-4000-8000-000000000002',
    'wool',
    '100% laine mérinos extra-fine',
    array['Lavage main à froid', 'Séchage à plat'],
    'Atelier Biella',
    'regular',
    'sweater',
    'icone',
    '[
      {"id": "taupe", "name": "Taupe", "slug": "taupe", "hex": "#8D7F71", "isDefault": true},
      {"id": "ivoire", "name": "Ivoire", "slug": "ivoire", "hex": "#EAE5DC"},
      {"id": "noir", "name": "Noir", "slug": "noir", "hex": "#1B1B1D"}
    ]'::jsonb,
    '[
      {"id": "size-s", "code": "S", "label": "Small", "sortOrder": 1},
      {"id": "size-m", "code": "M", "label": "Medium", "sortOrder": 2},
      {"id": "size-l", "code": "L", "label": "Large", "sortOrder": 3}
    ]'::jsonb,
    true,
    false,
    true
  )
on conflict (slug) do nothing;

-- Liaison collections ↔ produits
insert into public.collection_products (collection_id, product_id, sort_order)
values
  ('20000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', 1),
  ('20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 1),
  ('20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', 1),
  ('20000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000004', 1),
  ('20000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000005', 2)
on conflict (collection_id, product_id) do nothing;

-- Images produits (principales)
insert into public.product_images (id, product_id, url, alt, is_primary, sort_order)
values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '/images/prod-camel-coat.jpg', 'Manteau Solstice Camel en laine vierge', true, 0),
  ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', '/images/prod-denim-jacket.jpg', 'Veste Atelier Selvedge en denim brut', true, 0),
  ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', '/images/prod-leather-jacket.jpg', 'Blouson Nocturne en cuir d''agneau pleine fleur', true, 0),
  ('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', '/images/prod-linen-shirt.jpg', 'Chemise Lin Épure couleur écru', true, 0),
  ('40000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000005', '/images/prod-merino-sweater.jpg', 'Pull Mérinos Architecture couleur taupe', true, 0)
on conflict (id) do nothing;

-- Métadonnées 3D (procédurales tant qu'aucun fichier .glb réel n'est téléversé)
insert into public.product_3d_models (id, product_id, glb_url, format, is_procedural_demo, label, fabric_type, default_color_hex)
values
  ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '', 'glb', true, 'Aperçu 3D Manteau Solstice', 'wool', '#A67C52'),
  ('50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', '', 'glb', true, 'Aperçu 3D Veste Atelier', 'denim', '#2A384D'),
  ('50000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000003', '', 'glb', true, 'Aperçu 3D Blouson Nocturne', 'leather', '#161618'),
  ('50000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000004', '', 'glb', true, 'Aperçu 3D Chemise Épure', 'linen', '#EDE6DA'),
  ('50000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000005', '', 'glb', true, 'Aperçu 3D Pull Mérinos', 'wool', '#8D7F71')
on conflict (product_id) do nothing;

-- Variantes principales & stock initial
insert into public.product_variants (id, product_id, sku, color_id, color_name, color_hex, size_id, size_code, price, is_available)
values
  ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'W229-MNT-001-CAM-M', 'camel', 'Camel', '#A67C52', 'size-m', 'M', 680.00, true),
  ('60000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'W229-MNT-001-CAM-L', 'camel', 'Camel', '#A67C52', 'size-l', 'L', 680.00, true),
  ('60000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000002', 'W229-DNM-002-IND-M', 'indigo-brut', 'Indigo Brut', '#2A384D', 'size-m', 'M', 340.00, true),
  ('60000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000003', 'W229-CUR-003-NOI-M', 'noir-mat', 'Noir Mat', '#161618', 'size-m', 'M', 920.00, true),
  ('60000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000004', 'W229-CHM-004-ECR-S', 'ecru', 'Écru', '#EDE6DA', 'size-s', 'S', 185.00, true),
  ('60000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000005', 'W229-MLL-005-TAU-M', 'taupe', 'Taupe', '#8D7F71', 'size-m', 'M', 260.00, true)
on conflict (sku) do nothing;

insert into public.inventory (variant_id, quantity, reserved_quantity, low_stock_threshold)
values
  ('60000000-0000-4000-8000-000000000001', 6, 0, 2),
  ('60000000-0000-4000-8000-000000000002', 4, 0, 2),
  ('60000000-0000-4000-8000-000000000003', 8, 0, 2),
  ('60000000-0000-4000-8000-000000000004', 3, 0, 2),
  ('60000000-0000-4000-8000-000000000005', 10, 0, 3),
  ('60000000-0000-4000-8000-000000000006', 7, 0, 2)
on conflict (variant_id) do nothing;
