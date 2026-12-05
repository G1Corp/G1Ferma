-- Ferma: accounts, farms and records (PROPOSAL by Person 1 for the login screens — Person 5, review and own it).
-- Follows docs/Farm-Voice-Log-Hackathon-Plan.md, "Supabase: accounts and shared data".
-- Run once in Supabase → SQL Editor. Safe to run again (if not exists / or replace).
--
-- The app's login (G1Ferma_app/js/login.js) uses:
--   farm_members ⨝ farms   to find the user's farm after login
--   rpc create_farm(farm_name)  → the new farm (the user becomes its owner)
--   rpc join_farm(code)         → the farm with that invite code (the user becomes a worker)
-- Supabase → Authentication → Providers: Email on. For the demo you can turn off "Confirm email".

create table if not exists public.farms (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 1 and 80),
  invite_code text not null unique,
  created_at  timestamptz not null default now()
);

create table if not exists public.farm_members (
  farm_id    uuid not null references public.farms on delete cascade,
  user_id    uuid not null references auth.users on delete cascade,
  role       text not null default 'worker' check (role in ('owner', 'worker')),
  created_at timestamptz not null default now(),
  primary key (farm_id, user_id)
);

-- every Ferma record, one row each (collection = 'animals', 'events', 'ledger', …; data = the record as the app keeps it)
create table if not exists public.records (
  farm_id    uuid not null references public.farms on delete cascade,
  collection text not null,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users,
  deleted    boolean not null default false,
  primary key (farm_id, collection, id)
);

alter table public.farms        enable row level security;
alter table public.farm_members enable row level security;
alter table public.records      enable row level security;

-- is the logged-in user a member of this farm? (security definer: avoids the policies calling themselves)
create or replace function public.is_member(f uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.farm_members where farm_id = f and user_id = auth.uid());
$$;

drop policy if exists "members read their farm" on public.farms;
create policy "members read their farm" on public.farms for select to authenticated using (public.is_member(id));

drop policy if exists "members see the farm's people" on public.farm_members;
create policy "members see the farm's people" on public.farm_members for select to authenticated
  using (user_id = auth.uid() or public.is_member(farm_id));
-- no insert/update/delete policies on farms and farm_members: only create_farm / join_farm below change them

drop policy if exists "members read records" on public.records;
create policy "members read records" on public.records for select to authenticated using (public.is_member(farm_id));
drop policy if exists "members add records" on public.records;
create policy "members add records" on public.records for insert to authenticated with check (public.is_member(farm_id));
drop policy if exists "members change records" on public.records;
create policy "members change records" on public.records for update to authenticated
  using (public.is_member(farm_id)) with check (public.is_member(farm_id));
-- no delete policy: records are removed with deleted = true, so other phones learn about it

-- a new farm with a 6-character invite code; the user who makes it is the owner
create or replace function public.create_farm(farm_name text) returns public.farms
language plpgsql security definer set search_path = public as $$
declare
  f public.farms;
  c text;
begin
  if auth.uid() is null then raise exception 'not logged in'; end if;
  loop
    -- no 0/O or 1/I, so the code is easy to read out
    c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.farms where invite_code = c);
  end loop;
  insert into public.farms (name, invite_code) values (trim(farm_name), c) returning * into f;
  insert into public.farm_members (farm_id, user_id, role) values (f.id, auth.uid(), 'owner');
  return f;
end;
$$;

-- join the farm that has this invite code (as a worker)
create or replace function public.join_farm(code text) returns public.farms
language plpgsql security definer set search_path = public as $$
declare
  f public.farms;
begin
  if auth.uid() is null then raise exception 'not logged in'; end if;
  select * into f from public.farms where invite_code = upper(regexp_replace(code, '\s', '', 'g'));
  if f.id is null then raise exception 'invite code not found'; end if;
  insert into public.farm_members (farm_id, user_id, role) values (f.id, auth.uid(), 'worker') on conflict do nothing;
  return f;
end;
$$;

revoke all on function public.create_farm(text) from public, anon;
revoke all on function public.join_farm(text) from public, anon;
grant execute on function public.create_farm(text) to authenticated;
grant execute on function public.join_farm(text) to authenticated;

-- realtime for sync.js: other members' changes arrive live
do $$ begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null; end $$;
