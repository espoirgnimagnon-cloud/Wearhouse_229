-- =============================================================================
-- WEARHOUSE_229 — Configuration des buckets Supabase Storage & politiques RLS
-- À exécuter APRÈS la migration initiale (utilise private.is_admin()).
--
-- Buckets :
--   - product-images     (public lecture, images jpg/png/webp/avif, 8 Mo max)
--   - product-models-3d  (public lecture, modèles .glb/.gltf, 30 Mo max)
--   - collection-covers  (public lecture, images jpg/png/webp/avif, 10 Mo max)
--   - brand-assets       (public lecture, images/svg logos, 5 Mo max)
--   - fabric-textures    (public lecture, textures PBR jpg/png/webp, 10 Mo max)
--
-- Rappel sécurité Supabase Storage :
--   L'upsert requiert les permissions INSERT + SELECT + UPDATE.
--   Ici, la lecture est publique sur ces 5 buckets média, et toute écriture
--   (INSERT, UPDATE, DELETE) est strictement réservée à private.is_admin().
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'product-images',
    'product-images',
    true,
    8388608, -- 8 Mo
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'product-models-3d',
    'product-models-3d',
    true,
    31457280, -- 30 Mo
    array['model/gltf-binary', 'model/gltf+json', 'application/octet-stream']
  ),
  (
    'collection-covers',
    'collection-covers',
    true,
    10485760, -- 10 Mo
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'brand-assets',
    'brand-assets',
    true,
    5242880, -- 5 Mo
    array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
  ),
  (
    'fabric-textures',
    'fabric-textures',
    true,
    10485760, -- 10 Mo
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Lecture publique des médias catalogue
drop policy if exists "mv_storage_public_read" on storage.objects;
create policy "mv_storage_public_read"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id in (
      'product-images',
      'product-models-3d',
      'collection-covers',
      'brand-assets',
      'fabric-textures'
    )
  );

-- Insertion admin uniquement
drop policy if exists "mv_storage_admin_insert" on storage.objects;
create policy "mv_storage_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in (
      'product-images',
      'product-models-3d',
      'collection-covers',
      'brand-assets',
      'fabric-textures'
    )
    and (select private.is_admin())
  );

-- Mise à jour / upsert admin uniquement (USING + WITH CHECK obligatoires)
drop policy if exists "mv_storage_admin_update" on storage.objects;
create policy "mv_storage_admin_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in (
      'product-images',
      'product-models-3d',
      'collection-covers',
      'brand-assets',
      'fabric-textures'
    )
    and (select private.is_admin())
  )
  with check (
    bucket_id in (
      'product-images',
      'product-models-3d',
      'collection-covers',
      'brand-assets',
      'fabric-textures'
    )
    and (select private.is_admin())
  );

-- Suppression admin uniquement
drop policy if exists "mv_storage_admin_delete" on storage.objects;
create policy "mv_storage_admin_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in (
      'product-images',
      'product-models-3d',
      'collection-covers',
      'brand-assets',
      'fabric-textures'
    )
    and (select private.is_admin())
  );
