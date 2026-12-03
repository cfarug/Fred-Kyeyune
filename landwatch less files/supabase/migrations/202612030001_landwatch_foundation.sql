-- LandWatch MVP foundation: Supabase tables with row-level ownership.
-- Run in the Supabase SQL editor after enabling Supabase Auth.
-- This schema is prepared for cloud persistence; the current /workspace demo
-- intentionally uses browser-local storage until a Supabase project is configured.

create extension if not exists pgcrypto;

create table if not exists public.landwatch_parcels (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  parcel_reference text check (char_length(parcel_reference) <= 100),
  location text check (char_length(location) <= 160),
  notes text check (char_length(notes) <= 1000),
  boundary_geojson jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.landwatch_observations (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid not null references public.landwatch_parcels(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  observed_on date not null,
  source text not null default 'Other / unknown' check (char_length(source) <= 80),
  notes text not null check (char_length(notes) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists landwatch_parcels_owner_created_idx
  on public.landwatch_parcels(owner_id, created_at desc);
create index if not exists landwatch_observations_parcel_date_idx
  on public.landwatch_observations(parcel_id, observed_on desc);

alter table public.landwatch_parcels enable row level security;
alter table public.landwatch_observations enable row level security;

create policy "Owners manage their LandWatch parcels"
  on public.landwatch_parcels for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Owners manage observations for their parcels"
  on public.landwatch_observations for all
  using (
    auth.uid() = owner_id and exists (
      select 1 from public.landwatch_parcels p
      where p.id = parcel_id and p.owner_id = auth.uid()
    )
  )
  with check (
    auth.uid() = owner_id and exists (
      select 1 from public.landwatch_parcels p
      where p.id = parcel_id and p.owner_id = auth.uid()
    )
  );

-- Optional private evidence bucket. Create the bucket as PRIVATE in Storage
-- before enabling these policies. Object key format: <auth-user-uuid>/<parcel-uuid>/<filename>.
insert into storage.buckets (id, name, public)
values ('landwatch-evidence', 'landwatch-evidence', false)
on conflict (id) do update set public = false;

create policy "Owners read their LandWatch evidence"
  on storage.objects for select
  using (
    bucket_id = 'landwatch-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Owners upload their LandWatch evidence"
  on storage.objects for insert
  with check (
    bucket_id = 'landwatch-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Owners delete their LandWatch evidence"
  on storage.objects for delete
  using (
    bucket_id = 'landwatch-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
