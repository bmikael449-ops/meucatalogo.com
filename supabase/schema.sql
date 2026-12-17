-- Execute no SQL Editor do seu projeto Supabase.
-- Este script cria as tabelas, políticas e bucket usados pelo App.tsx.

create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  price numeric(10,2) not null default 0 check (price >= 0),
  compare_at_price numeric(10,2),
  image_url text not null default '',
  images text[] not null default '{}',
  category_id uuid references public.categories(id) on delete set null,
  variants jsonb not null default '[]'::jsonb,
  stock integer not null default 0 check (stock >= 0),
  featured boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'Anna Bolsas & Acessórios',
  tagline text not null default 'Acessórios que completam seu estilo.',
  whatsapp text not null default '',
  instagram text not null default '',
  minimum_order numeric(10,2) not null default 0,
  shipping_message text not null default 'Consulte as opções de entrega pelo WhatsApp.',
  announcement text not null default 'Novidades selecionadas para você',
  updated_at timestamptz not null default now()
);

insert into public.store_settings (id) values (1)
on conflict (id) do nothing;

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.store_settings enable row level security;

drop policy if exists "Public can read categories" on public.categories;
create policy "Public can read categories"
  on public.categories for select using (true);

drop policy if exists "Authenticated manage categories" on public.categories;
create policy "Authenticated manage categories"
  on public.categories for all to authenticated
  using (true) with check (true);

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products for select
  using (active = true or auth.role() = 'authenticated');

drop policy if exists "Authenticated manage products" on public.products;
create policy "Authenticated manage products"
  on public.products for all to authenticated
  using (true) with check (true);

drop policy if exists "Public can read store settings" on public.store_settings;
create policy "Public can read store settings"
  on public.store_settings for select using (true);

drop policy if exists "Authenticated update store settings" on public.store_settings;
create policy "Authenticated update store settings"
  on public.store_settings for update to authenticated
  using (true) with check (true);

drop policy if exists "Authenticated insert store settings" on public.store_settings;
create policy "Authenticated insert store settings"
  on public.store_settings for insert to authenticated
  with check (true);

insert into public.categories (name, slug, sort_order) values
  ('Bolsas', 'bolsas', 1),
  ('Bolsas de praia', 'bolsas-de-praia', 2),
  ('Carteiras', 'carteiras', 3),
  ('Cintos', 'cintos', 4),
  ('Acessórios', 'acessorios', 5)
on conflict (slug) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "Public read product images" on storage.objects;
create policy "Public read product images"
  on storage.objects for select
  using (bucket_id = 'product-images');

drop policy if exists "Authenticated upload product images" on storage.objects;
create policy "Authenticated upload product images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images');

drop policy if exists "Authenticated update product images" on storage.objects;
create policy "Authenticated update product images"
  on storage.objects for update to authenticated
  using (bucket_id = 'product-images')
  with check (bucket_id = 'product-images');

drop policy if exists "Authenticated delete product images" on storage.objects;
create policy "Authenticated delete product images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'product-images');
