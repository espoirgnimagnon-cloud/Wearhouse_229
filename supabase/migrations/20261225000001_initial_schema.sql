-- =============================================================================
-- WEARHOUSE_229 — Schéma PostgreSQL initial (Supabase)
-- Migration : 20261225000001_initial_schema.sql
--
-- Tables (14) :
--   1. profiles              (rôles utilisateurs : customer | editor | admin)
--   2. categories            (catégories catalogue)
--   3. collections           (collections saisonnières / éditoriales)
--   4. products              (pièces couture)
--   5. product_variants      (combinaisons couleur / taille / SKU / prix)
--   6. collection_products   (liaison N-N collections ↔ produits)
--   7. product_images        (galerie photo haute résolution)
--   8. product_3d_models     (fichiers .glb / .gltf & paramètres PBR 3D)
--   9. inventory             (stocks & mouvements par variante)
--  10. orders                (commandes / demandes WhatsApp / checkout futur)
--  11. order_items           (lignes figées de commande)
--  12. appointments          (demandes de rendez-vous — statut initial pending)
--  13. store_settings        (configuration globale boutique singleton)
--  14. contact_messages      (messages du formulaire de contact)
--
-- Principes de sécurité appliqués :
--   - RLS activé sur TOUTES les tables du schéma public
--   - Pas d'utilisation de auth.role() (déprécié) : clause TO explicite
--   - Pas de user_metadata pour les autorisations : rôle stocké dans profiles
--   - Fonction private.is_admin() isolée dans un schéma non exposé,
--     search_path verrouillé à '', vérification explicite de auth.uid()
--   - Wrapper public.is_admin() SECURITY INVOKER pour usage applicatif/SQL
--   - Fonctions auth.uid() et is_admin() encapsulées dans (select ...)
--   - Clauses USING ET WITH CHECK sur chaque politique UPDATE
--   - Protection anti-élévation de privilège sur profiles.role
--   - Index sur toutes les clés étrangères, slugs, statuts et colonnes RLS
--   - Privilèges SQL explicites (principe du moindre privilège)
-- =============================================================================

-- Extensions requises (pgcrypto pour gen_random_uuid)
create extension if not exists pgcrypto with schema extensions;

-- Schéma privé (non exposé via l'API Data PostgREST)
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Fonctions utilitaires & triggers
-- -----------------------------------------------------------------------------

-- Mise à jour automatique de updated_at (SECURITY INVOKER)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. profiles (rôles applicatifs liés à auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  phone text,
  role text not null default 'customer'
    check (role in ('customer', 'editor', 'admin')),
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_email_idx on public.profiles (email);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Fonction interne SECURITY DEFINER pour éviter la récursion RLS sur profiles
-- Placée dans le schéma non exposé `private`
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- Alias lisible public.is_admin() (SECURITY INVOKER, délègue à private.is_admin())
create or replace function public.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select (select private.is_admin());
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Empêche un utilisateur non-admin de modifier son propre rôle
create or replace function private.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    if not (select private.is_admin()) then
      raise exception 'Modification du rôle interdite.';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.prevent_role_escalation() from public, anon, authenticated;

create trigger profiles_prevent_role_escalation
  before update on public.profiles
  for each row execute function private.prevent_role_escalation();

-- Création automatique d'un profil `customer` à chaque inscription auth.users
-- Ne lit JAMAIS de rôle depuis raw_user_meta_data (anti-élévation de privilège)
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 2. categories
-- -----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) > 0),
  description text,
  image_url text,
  sort_order integer not null default 0 check (sort_order >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists categories_slug_idx on public.categories (slug);
create index if not exists categories_active_sort_idx
  on public.categories (is_active, sort_order);

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. collections
-- -----------------------------------------------------------------------------
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) > 0),
  season text,
  description text,
  hero_image_url text,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists collections_slug_idx on public.collections (slug);
create index if not exists collections_active_featured_idx
  on public.collections (is_active, is_featured, sort_order);

create trigger collections_set_updated_at
  before update on public.collections
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. products
-- -----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  sku text not null unique check (length(trim(sku)) > 0),
  name text not null check (length(trim(name)) > 0),
  short_description text not null default '',
  description text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  compare_at_price numeric(12, 2)
    check (compare_at_price is null or compare_at_price >= 0),
  currency text not null default 'EUR' check (currency in ('EUR', 'XOF')),
  category_id uuid not null references public.categories (id) on delete restrict,
  fabric_type text not null default 'wool'
    check (fabric_type in ('cotton', 'denim', 'leather', 'wool', 'polyester', 'linen', 'silk', 'cashmere')),
  composition text not null default '',
  care_instructions text[] not null default '{}',
  origin text not null default 'Atelier Paris',
  fit text not null default 'tailored'
    check (fit in ('slim', 'tailored', 'regular', 'relaxed', 'oversized')),
  silhouette text not null default 'coat'
    check (silhouette in ('coat', 'denim_jacket', 'leather_jacket', 'shirt', 'sweater', 'trousers', 'tshirt', 'dress')),
  badge text
    check (badge is null or badge in ('nouveau', 'edition_limitee', 'icone', 'precommande', 'sur_mesure')),
  colors jsonb not null default '[]'::jsonb,
  sizes jsonb not null default '[]'::jsonb,
  is_featured boolean not null default false,
  is_new boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists products_slug_idx on public.products (slug);
create index if not exists products_sku_idx on public.products (sku);
create index if not exists products_category_id_idx on public.products (category_id);
create index if not exists products_active_featured_idx
  on public.products (is_active, is_featured, created_at desc);
create index if not exists products_fabric_silhouette_idx
  on public.products (fabric_type, silhouette) where is_active = true;

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. product_variants
-- -----------------------------------------------------------------------------
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique check (length(trim(sku)) > 0),
  color_id text not null,
  color_name text not null default '',
  color_hex text not null default '#1c1b19'
    check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  size_id text not null,
  size_code text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  compare_at_price numeric(12, 2)
    check (compare_at_price is null or compare_at_price >= 0),
  image_url text,
  is_available boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (product_id, color_id, size_id)
);

create index if not exists product_variants_product_id_idx
  on public.product_variants (product_id);
create index if not exists product_variants_sku_idx
  on public.product_variants (sku);
create index if not exists product_variants_available_idx
  on public.product_variants (product_id, is_available);

create trigger product_variants_set_updated_at
  before update on public.product_variants
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. collection_products (liaison N-N)
-- -----------------------------------------------------------------------------
create table if not exists public.collection_products (
  collection_id uuid not null references public.collections (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  primary key (collection_id, product_id)
);

create index if not exists collection_products_product_id_idx
  on public.collection_products (product_id);
create index if not exists collection_products_sort_idx
  on public.collection_products (collection_id, sort_order);

-- -----------------------------------------------------------------------------
-- 7. product_images
-- -----------------------------------------------------------------------------
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  url text not null check (length(trim(url)) > 0),
  alt text not null default '',
  color_id text,
  is_primary boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists product_images_product_id_idx
  on public.product_images (product_id, sort_order);
create unique index if not exists product_images_single_primary_idx
  on public.product_images (product_id) where is_primary = true;

-- -----------------------------------------------------------------------------
-- 8. product_3d_models
-- -----------------------------------------------------------------------------
create table if not exists public.product_3d_models (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null unique references public.products (id) on delete cascade,
  glb_url text not null default '',
  format text not null default 'glb' check (format in ('glb', 'gltf')),
  is_procedural_demo boolean not null default false,
  label text not null default 'Modèle 3D',
  fabric_type text not null default 'wool'
    check (fabric_type in ('cotton', 'denim', 'leather', 'wool', 'polyester', 'linen', 'silk', 'cashmere')),
  default_color_hex text not null default '#1c1b19'
    check (default_color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  scale numeric(6, 3) not null default 1.000 check (scale > 0),
  y_offset numeric(6, 3) not null default 0.000,
  camera_target jsonb,
  camera_distance numeric(6, 3) check (camera_distance is null or camera_distance > 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists product_3d_models_product_id_idx
  on public.product_3d_models (product_id);

create trigger product_3d_models_set_updated_at
  before update on public.product_3d_models
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. inventory (stock par variante)
-- -----------------------------------------------------------------------------
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null unique references public.product_variants (id) on delete cascade,
  quantity integer not null default 0 check (quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0),
  low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint inventory_reserved_lte_quantity check (reserved_quantity <= quantity)
);

create index if not exists inventory_variant_id_idx on public.inventory (variant_id);
create index if not exists inventory_low_stock_idx
  on public.inventory (quantity) where quantity <= 5;

create trigger inventory_set_updated_at
  before update on public.inventory
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 10. orders
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (length(trim(reference)) > 0),
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'whatsapp_sent', 'confirmed', 'preparing', 'shipped', 'completed', 'cancelled')),
  customer_name text not null check (length(trim(customer_name)) >= 2),
  customer_email text not null check (customer_email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  customer_phone text not null check (length(trim(customer_phone)) >= 6),
  shipping_address text not null check (length(trim(shipping_address)) >= 4),
  city text not null check (length(trim(city)) >= 2),
  country text not null check (length(trim(country)) >= 2),
  notes text,
  payment_method text not null default 'whatsapp'
    check (payment_method in ('whatsapp', 'cash_on_delivery', 'mobile_money', 'card', 'bank_transfer')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'pending', 'paid', 'refunded', 'failed')),
  currency text not null default 'EUR' check (currency in ('EUR', 'XOF')),
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  shipping_fee numeric(12, 2) not null default 0 check (shipping_fee >= 0),
  discount_amount numeric(12, 2) not null default 0 check (discount_amount >= 0),
  total numeric(12, 2) not null check (total >= 0),
  whatsapp_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists orders_reference_idx on public.orders (reference);
create index if not exists orders_user_id_idx on public.orders (user_id);
create index if not exists orders_status_created_idx
  on public.orders (status, created_at desc);

create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 11. order_items
-- -----------------------------------------------------------------------------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  sku text not null,
  product_name text not null,
  color_name text not null default '',
  color_hex text not null default '#1c1b19',
  size_code text not null default '',
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  image_url text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists order_items_product_id_idx on public.order_items (product_id);
create index if not exists order_items_variant_id_idx on public.order_items (variant_id);

-- -----------------------------------------------------------------------------
-- 12. appointments (statut initial toujours 'pending' — jamais auto-confirmé)
-- -----------------------------------------------------------------------------
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (length(trim(reference)) > 0),
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'declined', 'completed', 'cancelled')),
  customer_name text not null check (length(trim(customer_name)) >= 2),
  customer_email text not null check (customer_email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  customer_phone text not null check (length(trim(customer_phone)) >= 6),
  preferred_date date not null,
  preferred_slot text not null check (length(trim(preferred_slot)) >= 3),
  service_type text not null
    check (service_type in ('essayage_prive', 'conseil_style', 'prise_de_mesures', 'retouches', 'collection_privee')),
  product_ids uuid[] not null default '{}',
  notes text,
  admin_notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists appointments_reference_idx on public.appointments (reference);
create index if not exists appointments_user_id_idx on public.appointments (user_id);
create index if not exists appointments_status_date_idx
  on public.appointments (status, preferred_date asc);

create trigger appointments_set_updated_at
  before update on public.appointments
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 13. store_settings (singleton id = 'default')
-- -----------------------------------------------------------------------------
create table if not exists public.store_settings (
  id text primary key default 'default' check (id = 'default'),
  name text not null default 'WEARHOUSE_229',
  tagline text not null default 'Tailoring sculptural & matières nobles',
  logo_url text not null default '',
  whatsapp_number text not null default '',
  email text not null default 'contact@wearhouse229.example',
  phone text not null default '',
  address text not null default '',
  city text not null default 'Paris',
  country text not null default 'France',
  opening_hours jsonb not null default '[]'::jsonb,
  socials jsonb not null default '{}'::jsonb,
  hero_title text not null default 'WEARHOUSE_229',
  hero_subtitle text not null default 'Silhouettes architecturales en 3D interactive.',
  hero_image_url text not null default '/images/hero-editorial.jpg',
  maps_embed_url text not null default '',
  currency text not null default 'EUR' check (currency in ('EUR', 'XOF')),
  currency_symbol text not null default '€',
  demo_mode_banner boolean not null default false,
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger store_settings_set_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 14. contact_messages
-- -----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) >= 2),
  email text not null check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  phone text,
  subject text not null check (length(trim(subject)) >= 2),
  message text not null check (length(trim(message)) >= 10),
  is_read boolean not null default false,
  is_archived boolean not null default false,
  replied_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists contact_messages_unread_idx
  on public.contact_messages (is_read, is_archived, created_at desc);

-- =============================================================================
-- PRIVILÈGES DE BASE (principe du moindre privilège)
-- =============================================================================
grant usage on schema public to anon, authenticated;

-- Lecture catalogue public
grant select on public.categories, public.collections, public.products,
  public.product_variants, public.collection_products, public.product_images,
  public.product_3d_models, public.inventory, public.store_settings
  to anon, authenticated;

-- Insertion publique contrôlée (soumise à RLS)
grant insert on public.orders, public.order_items, public.appointments, public.contact_messages
  to anon, authenticated;

-- Utilisateurs authentifiés (profil personnel + commandes/rdv personnels + opérations admin filtrées par RLS)
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on
  public.categories, public.collections, public.products,
  public.product_variants, public.collection_products, public.product_images,
  public.product_3d_models, public.inventory, public.store_settings,
  public.orders, public.order_items, public.appointments, public.contact_messages
  to authenticated;

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) — activé sur TOUTES les 14 tables
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.collections enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.collection_products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_3d_models enable row level security;
alter table public.inventory enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.appointments enable row level security;
alter table public.store_settings enable row level security;
alter table public.contact_messages enable row level security;

-- ---- profiles ----
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));

-- ---- categories ----
drop policy if exists "categories_select_public_active" on public.categories;
create policy "categories_select_public_active"
  on public.categories for select
  to anon, authenticated
  using (is_active = true or (select private.is_admin()));

drop policy if exists "categories_admin_insert" on public.categories;
create policy "categories_admin_insert"
  on public.categories for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "categories_admin_update" on public.categories;
create policy "categories_admin_update"
  on public.categories for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "categories_admin_delete" on public.categories;
create policy "categories_admin_delete"
  on public.categories for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- collections ----
drop policy if exists "collections_select_public_active" on public.collections;
create policy "collections_select_public_active"
  on public.collections for select
  to anon, authenticated
  using (is_active = true or (select private.is_admin()));

drop policy if exists "collections_admin_insert" on public.collections;
create policy "collections_admin_insert"
  on public.collections for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "collections_admin_update" on public.collections;
create policy "collections_admin_update"
  on public.collections for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "collections_admin_delete" on public.collections;
create policy "collections_admin_delete"
  on public.collections for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- products ----
drop policy if exists "products_select_public_active" on public.products;
create policy "products_select_public_active"
  on public.products for select
  to anon, authenticated
  using (is_active = true or (select private.is_admin()));

drop policy if exists "products_admin_insert" on public.products;
create policy "products_admin_insert"
  on public.products for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "products_admin_update" on public.products;
create policy "products_admin_update"
  on public.products for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "products_admin_delete" on public.products;
create policy "products_admin_delete"
  on public.products for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- product_variants ----
drop policy if exists "product_variants_select_public_active" on public.product_variants;
create policy "product_variants_select_public_active"
  on public.product_variants for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = product_variants.product_id
        and p.is_active = true
    )
    or (select private.is_admin())
  );

drop policy if exists "product_variants_admin_insert" on public.product_variants;
create policy "product_variants_admin_insert"
  on public.product_variants for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "product_variants_admin_update" on public.product_variants;
create policy "product_variants_admin_update"
  on public.product_variants for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "product_variants_admin_delete" on public.product_variants;
create policy "product_variants_admin_delete"
  on public.product_variants for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- collection_products ----
drop policy if exists "collection_products_select_public" on public.collection_products;
create policy "collection_products_select_public"
  on public.collection_products for select
  to anon, authenticated
  using (
    (
      exists (
        select 1 from public.collections c
        where c.id = collection_products.collection_id and c.is_active = true
      )
      and exists (
        select 1 from public.products p
        where p.id = collection_products.product_id and p.is_active = true
      )
    )
    or (select private.is_admin())
  );

drop policy if exists "collection_products_admin_insert" on public.collection_products;
create policy "collection_products_admin_insert"
  on public.collection_products for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "collection_products_admin_update" on public.collection_products;
create policy "collection_products_admin_update"
  on public.collection_products for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "collection_products_admin_delete" on public.collection_products;
create policy "collection_products_admin_delete"
  on public.collection_products for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- product_images ----
drop policy if exists "product_images_select_public_active" on public.product_images;
create policy "product_images_select_public_active"
  on public.product_images for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id and p.is_active = true
    )
    or (select private.is_admin())
  );

drop policy if exists "product_images_admin_insert" on public.product_images;
create policy "product_images_admin_insert"
  on public.product_images for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "product_images_admin_update" on public.product_images;
create policy "product_images_admin_update"
  on public.product_images for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "product_images_admin_delete" on public.product_images;
create policy "product_images_admin_delete"
  on public.product_images for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- product_3d_models ----
drop policy if exists "product_3d_models_select_public_active" on public.product_3d_models;
create policy "product_3d_models_select_public_active"
  on public.product_3d_models for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = product_3d_models.product_id and p.is_active = true
    )
    or (select private.is_admin())
  );

drop policy if exists "product_3d_models_admin_insert" on public.product_3d_models;
create policy "product_3d_models_admin_insert"
  on public.product_3d_models for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "product_3d_models_admin_update" on public.product_3d_models;
create policy "product_3d_models_admin_update"
  on public.product_3d_models for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "product_3d_models_admin_delete" on public.product_3d_models;
create policy "product_3d_models_admin_delete"
  on public.product_3d_models for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- inventory ----
drop policy if exists "inventory_select_public_active" on public.inventory;
create policy "inventory_select_public_active"
  on public.inventory for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.product_variants pv
      join public.products p on p.id = pv.product_id
      where pv.id = inventory.variant_id and p.is_active = true
    )
    or (select private.is_admin())
  );

drop policy if exists "inventory_admin_insert" on public.inventory;
create policy "inventory_admin_insert"
  on public.inventory for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "inventory_admin_update" on public.inventory;
create policy "inventory_admin_update"
  on public.inventory for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "inventory_admin_delete" on public.inventory;
create policy "inventory_admin_delete"
  on public.inventory for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- orders ----
-- Lecture : uniquement admin ou propriétaire connecté
drop policy if exists "orders_select_own_or_admin" on public.orders;
create policy "orders_select_own_or_admin"
  on public.orders for select
  to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- Insertion publique contrôlée : statut initial strictement 'pending', paiement non confirmé
drop policy if exists "orders_insert_public_pending" on public.orders;
create policy "orders_insert_public_pending"
  on public.orders for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and payment_status in ('unpaid', 'pending')
    and (user_id is null or user_id = (select auth.uid()))
    and subtotal >= 0
    and shipping_fee >= 0
    and discount_amount >= 0
    and total >= 0
  );

drop policy if exists "orders_admin_update" on public.orders;
create policy "orders_admin_update"
  on public.orders for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "orders_admin_delete" on public.orders;
create policy "orders_admin_delete"
  on public.orders for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- order_items ----
drop policy if exists "order_items_select_own_or_admin" on public.order_items;
create policy "order_items_select_own_or_admin"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.user_id = (select auth.uid()) or (select private.is_admin()))
    )
  );

drop policy if exists "order_items_insert_for_pending_order" on public.order_items;
create policy "order_items_insert_for_pending_order"
  on public.order_items for insert
  to anon, authenticated
  with check (
    quantity > 0
    and unit_price >= 0
    and line_total >= 0
    and exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and o.status = 'pending'
        and (o.user_id is null or o.user_id = (select auth.uid()))
    )
  );

drop policy if exists "order_items_admin_update" on public.order_items;
create policy "order_items_admin_update"
  on public.order_items for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "order_items_admin_delete" on public.order_items;
create policy "order_items_admin_delete"
  on public.order_items for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- appointments ----
drop policy if exists "appointments_select_own_or_admin" on public.appointments;
create policy "appointments_select_own_or_admin"
  on public.appointments for select
  to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- Insertion publique contrôlée : statut initial strictement 'pending' (jamais auto-confirmé)
drop policy if exists "appointments_insert_public_pending" on public.appointments;
create policy "appointments_insert_public_pending"
  on public.appointments for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and (user_id is null or user_id = (select auth.uid()))
    and admin_notes is null
  );

drop policy if exists "appointments_admin_update" on public.appointments;
create policy "appointments_admin_update"
  on public.appointments for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "appointments_admin_delete" on public.appointments;
create policy "appointments_admin_delete"
  on public.appointments for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- store_settings ----
drop policy if exists "store_settings_select_public" on public.store_settings;
create policy "store_settings_select_public"
  on public.store_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "store_settings_admin_insert" on public.store_settings;
create policy "store_settings_admin_insert"
  on public.store_settings for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists "store_settings_admin_update" on public.store_settings;
create policy "store_settings_admin_update"
  on public.store_settings for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "store_settings_admin_delete" on public.store_settings;
create policy "store_settings_admin_delete"
  on public.store_settings for delete
  to authenticated
  using ((select private.is_admin()));

-- ---- contact_messages ----
drop policy if exists "contact_messages_insert_public" on public.contact_messages;
create policy "contact_messages_insert_public"
  on public.contact_messages for insert
  to anon, authenticated
  with check (
    is_read = false
    and is_archived = false
    and replied_at is null
  );

drop policy if exists "contact_messages_admin_select" on public.contact_messages;
create policy "contact_messages_admin_select"
  on public.contact_messages for select
  to authenticated
  using ((select private.is_admin()));

drop policy if exists "contact_messages_admin_update" on public.contact_messages;
create policy "contact_messages_admin_update"
  on public.contact_messages for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "contact_messages_admin_delete" on public.contact_messages;
create policy "contact_messages_admin_delete"
  on public.contact_messages for delete
  to authenticated
  using ((select private.is_admin()));
