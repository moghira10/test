-- Mosque Connect — Supabase schema, RLS policies, and seed data.
-- Run this once in the Supabase SQL Editor (Project -> SQL Editor -> New query).
-- Safe to re-run: uses "if not exists" / "or replace" throughout, except the
-- seed inserts at the bottom (guarded by a "no mosques yet" check).

-- ============================================================
-- Tables (Section 6 of the spec)
-- ============================================================

create table if not exists mosques (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  latitude double precision not null,
  longitude double precision not null,
  description text,
  photo_url text,
  contact_phone text,
  contact_visible boolean not null default false,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists prayer_schedules (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references mosques(id) on delete cascade,
  prayer_name text not null check (prayer_name in ('Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Jumuah')),
  time text not null, -- "HH:MM", 24h
  effective_from date not null default current_date,
  effective_to date,
  is_recurring boolean not null default true,
  updated_at timestamptz not null default now()
);

create index if not exists prayer_schedules_mosque_id_idx on prayer_schedules(mosque_id);

-- One row per admin login, keyed by the corresponding auth.users id.
-- mosque_id is null for super admins. email is denormalized from
-- auth.users because the frontend (anon key only, no service role) cannot
-- query auth.users directly — this is the only way the super admin UI can
-- show/look up which login belongs to which mosque.
create table if not exists admin_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  mosque_id uuid references mosques(id) on delete set null,
  email text not null,
  role text not null check (role in ('mosque_admin', 'super_admin')),
  created_at timestamptz not null default now()
);

-- Future-ready per Section 9's roadmap — reserved shape only, no policies/UI
-- wired up to these in v1.
create table if not exists charity_requests (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references mosques(id) on delete cascade,
  title text not null,
  description text,
  target_amount numeric,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references mosques(id) on delete cascade,
  title text not null,
  body text,
  posted_at timestamptz not null default now(),
  expires_at timestamptz
);

create table if not exists book_requests (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references mosques(id) on delete cascade,
  title text not null,
  requested_by text,
  status text not null default 'requested'
);

create table if not exists qa_threads (
  id uuid primary key default gen_random_uuid(),
  mosque_id uuid not null references mosques(id) on delete cascade,
  question text not null,
  answer text,
  answered_by text,
  posted_at timestamptz not null default now()
);

-- ============================================================
-- Helper functions (avoid recursive RLS lookups on admin_profiles)
-- ============================================================

create or replace function is_super_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from admin_profiles where id = auth.uid() and role = 'super_admin'
  );
$$;

create or replace function my_mosque_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select mosque_id from admin_profiles where id = auth.uid();
$$;

-- ============================================================
-- Row Level Security
-- ============================================================

alter table mosques enable row level security;
alter table prayer_schedules enable row level security;
alter table admin_profiles enable row level security;

drop policy if exists "public_select_active_mosques" on mosques;
create policy "public_select_active_mosques" on mosques
  for select using (status = 'active');

drop policy if exists "admin_select_own_mosque" on mosques;
create policy "admin_select_own_mosque" on mosques
  for select using (id = my_mosque_id());

drop policy if exists "admin_update_own_mosque" on mosques;
create policy "admin_update_own_mosque" on mosques
  for update using (id = my_mosque_id()) with check (id = my_mosque_id());

drop policy if exists "super_admin_all_mosques" on mosques;
create policy "super_admin_all_mosques" on mosques
  for all using (is_super_admin()) with check (is_super_admin());

drop policy if exists "public_select_schedules_of_active_mosques" on prayer_schedules;
create policy "public_select_schedules_of_active_mosques" on prayer_schedules
  for select using (
    exists (select 1 from mosques m where m.id = prayer_schedules.mosque_id and m.status = 'active')
  );

drop policy if exists "admin_manage_own_schedules" on prayer_schedules;
create policy "admin_manage_own_schedules" on prayer_schedules
  for all using (mosque_id = my_mosque_id()) with check (mosque_id = my_mosque_id());

drop policy if exists "super_admin_all_schedules" on prayer_schedules;
create policy "super_admin_all_schedules" on prayer_schedules
  for all using (is_super_admin()) with check (is_super_admin());

drop policy if exists "self_select_profile" on admin_profiles;
create policy "self_select_profile" on admin_profiles
  for select using (id = auth.uid());

drop policy if exists "super_admin_select_all_profiles" on admin_profiles;
create policy "super_admin_select_all_profiles" on admin_profiles
  for select using (is_super_admin());

drop policy if exists "super_admin_insert_profiles" on admin_profiles;
create policy "super_admin_insert_profiles" on admin_profiles
  for insert with check (is_super_admin());

drop policy if exists "super_admin_update_profiles" on admin_profiles;
create policy "super_admin_update_profiles" on admin_profiles
  for update using (is_super_admin()) with check (is_super_admin());

-- ============================================================
-- Seed data — 3 sample Hyderabad mosques + recurring prayer times.
-- (Admin logins are NOT seeded here — see docs/supabase/README.md for how
-- to bootstrap the first super admin, since that needs an auth.users row
-- created via the Supabase Dashboard.)
-- ============================================================

do $$
declare
  v_count int;
  v_mosque_id uuid;
  v_now timestamptz := now();
begin
  select count(*) into v_count from mosques;
  if v_count > 0 then
    raise notice 'mosques table already has data — skipping seed.';
    return;
  end if;

  -- Masjid-e-Noor
  insert into mosques (name, address, latitude, longitude, description)
  values ('Masjid-e-Noor', 'Road No. 12, Banjara Hills, Hyderabad, Telangana', 17.4126, 78.4483,
          'A welcoming neighborhood mosque with daily congregational prayers.')
  returning id into v_mosque_id;

  insert into prayer_schedules (mosque_id, prayer_name, time, effective_from, is_recurring)
  values
    (v_mosque_id, 'Fajr', '05:10', current_date, true),
    (v_mosque_id, 'Dhuhr', '12:30', current_date, true),
    (v_mosque_id, 'Asr', '16:45', current_date, true),
    (v_mosque_id, 'Maghrib', '18:40', current_date, true),
    (v_mosque_id, 'Isha', '20:00', current_date, true),
    (v_mosque_id, 'Jumuah', '13:15', current_date, true);

  -- Toli Masjid
  insert into mosques (name, address, latitude, longitude, description)
  values ('Toli Masjid', 'Karwan, Hyderabad, Telangana', 17.3766, 78.4497,
          'Historic mosque serving the Karwan community.')
  returning id into v_mosque_id;

  insert into prayer_schedules (mosque_id, prayer_name, time, effective_from, is_recurring)
  values
    (v_mosque_id, 'Fajr', '05:10', current_date, true),
    (v_mosque_id, 'Dhuhr', '12:30', current_date, true),
    (v_mosque_id, 'Asr', '16:45', current_date, true),
    (v_mosque_id, 'Maghrib', '18:40', current_date, true),
    (v_mosque_id, 'Isha', '20:00', current_date, true),
    (v_mosque_id, 'Jumuah', '13:15', current_date, true);

  -- Masjid Al-Falah
  insert into mosques (name, address, latitude, longitude, description)
  values ('Masjid Al-Falah', 'Tolichowki, Hyderabad, Telangana', 17.3958, 78.4065,
          'Active mosque with regular Jumu''ah khutbahs.')
  returning id into v_mosque_id;

  insert into prayer_schedules (mosque_id, prayer_name, time, effective_from, is_recurring)
  values
    (v_mosque_id, 'Fajr', '05:10', current_date, true),
    (v_mosque_id, 'Dhuhr', '12:30', current_date, true),
    (v_mosque_id, 'Asr', '16:45', current_date, true),
    (v_mosque_id, 'Maghrib', '18:40', current_date, true),
    (v_mosque_id, 'Isha', '20:00', current_date, true),
    (v_mosque_id, 'Jumuah', '13:15', current_date, true);
end $$;
