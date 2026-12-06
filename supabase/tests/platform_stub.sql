-- Supabase platform stand-ins + the original (pre-migrations-folder) base
-- schema, so that EVERY file in supabase/migrations/ can be replayed in order
-- on a bare local Postgres and the resulting policies tested for real.
-- Used by scripts/test-db.sh. Not a migration; never apply to a real project.
--
-- auth.uid() reads request.jwt.claim.sub exactly like Supabase does, so a test
-- impersonates a user with:
--   SELECT set_config('request.jwt.claim.sub', '<uuid>', false); SET ROLE authenticated;
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname='supabase_admin') then create role supabase_admin nologin; end if;
  if not exists (select 1 from pg_roles where rolname='postgres') then create role postgres; end if;
end $$;
create extension if not exists pgcrypto;
create schema if not exists extensions;
create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text, encrypted_password text, email_confirmed_at timestamptz,
  raw_user_meta_data jsonb default '{}'::jsonb, raw_app_meta_data jsonb default '{}'::jsonb,
  last_sign_in_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now(),
  aud text, role text, instance_id uuid, banned_until timestamptz, deleted_at timestamptz
);
create or replace function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create or replace function auth.role() returns text language sql stable as
$$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
create or replace function auth.jwt() returns jsonb language sql stable as
$$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[], owner uuid, created_at timestamptz default now(), updated_at timestamptz default now());
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
  name text, owner uuid, owner_id text, metadata jsonb, created_at timestamptz default now(), updated_at timestamptz default now(),
  last_accessed_at timestamptz, path_tokens text[] generated always as (string_to_array(name, '/')) stored, unique(bucket_id, name));
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql immutable as
$$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'),1)-1] $$;
create or replace function storage.filename(name text) returns text language sql immutable as
$$ select (string_to_array(name, '/'))[array_length(string_to_array(name, '/'),1)] $$;
create or replace function storage.extension(name text) returns text language sql immutable as
$$ select reverse(split_part(reverse(name), '.', 1)) $$;
grant usage on schema storage, auth to anon, authenticated, service_role;
grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
grant select on auth.users to service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
grant usage, create on schema public to anon, authenticated, service_role;
-- Original (pre-migrations-folder) LedgerX base schema, reconstructed from database.types.ts
create table public.households (id uuid primary key default gen_random_uuid(), name text not null, created_at timestamptz not null default now());
create table public.household_members (id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')), created_at timestamptz not null default now(),
  unique (household_id, user_id));
create table public.expenses (id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  expense_date date not null, vendor text, total numeric(12,2) not null default 0, currency text not null default 'USD',
  category text, notes text, transcript text, image_path text, image_mime text, image_width int, image_height int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.exports (id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade, requested_by uuid not null references auth.users(id),
  start_date date not null, end_date date not null, status text not null default 'queued', file_path text,
  created_at timestamptz not null default now(), completed_at timestamptz);
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.expenses enable row level security;
alter table public.exports enable row level security;
insert into storage.buckets(id,name,public) values ('receipts','receipts',false) on conflict do nothing;
