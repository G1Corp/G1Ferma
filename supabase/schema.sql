-- Ferma: accounts and shared farm data.
-- Design: docs/Farm-Voice-Log-Hackathon-Plan.md, "Supabase: accounts and shared data".
-- Run once on an empty project (Supabase → SQL Editor, or as a migration).
--
-- farms         one row per farm, with its invite code
-- farm_members  who belongs to which farm (owner / worker)
-- records       every Ferma record: collection = the list in Store.state ('animals', 'events', ...),
--               id = the record's id, data = the record exactly as the app keeps it.
--               settings and flock are one record each (collection 'settings' id 'farm', collection 'flock' id 'flock').
--
-- Rules (row-level security): you only see and change data of farms you are a member of.
-- You get into a farm only through create_farm() or join_farm(code).

-- ---------------------------------------------------------------- tables

create table public.farms (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default '',
  invite_code text not null unique,
  created_by  uuid not null references auth.users (id),
  created_at  timestamptz not null default now()
);
create index farms_created_by_idx on public.farms (created_by);

create table public.farm_members (
  farm_id      uuid not null references public.farms (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null default 'worker' check (role in ('owner', 'worker')),
  display_name text not null default '',          -- shown as "Agim logged 14 L"
  joined_at    timestamptz not null default now(),
  primary key (farm_id, user_id)
);
create index farm_members_user_idx on public.farm_members (user_id);

create table public.records (
  farm_id    uuid not null references public.farms (id) on delete cascade,
  collection text not null check (collection ~ '^[A-Za-z]{1,40}$'),
  id         text not null check (length(id) between 1 and 100),
  data       jsonb not null default '{}'::jsonb check (pg_column_size(data) < 100000),
  deleted    boolean not null default false,      -- deletes are a flag, so other phones learn about them
  updated_at timestamptz not null default now(),  -- set by the server (trigger below), never by the phone
  updated_by uuid references auth.users (id),     -- set by the server: who saved it last
  primary key (farm_id, collection, id)
);
create index records_farm_updated_idx on public.records (farm_id, updated_at);
create index records_updated_by_idx on public.records (updated_by);

-- updated_at and updated_by always come from the server, whatever the phone sends
create function public.records_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger records_touch before insert or update on public.records
for each row execute function public.records_touch();

-- ---------------------------------------------------------------- helpers (not reachable through the API)

create schema if not exists private;

create function private.is_member(f uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.farm_members m where m.farm_id = f and m.user_id = auth.uid());
$$;

create function private.is_owner(f uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.farm_members m where m.farm_id = f and m.user_id = auth.uid() and m.role = 'owner');
$$;

-- 8 characters without look-alikes (no 0 O 1 I), e.g. K7P2QX9M
create function private.new_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- 32 characters
  b bytea := extensions.gen_random_bytes(8);
  code text := '';
begin
  for i in 0..7 loop
    code := code || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
  end loop;
  return code;
end $$;

revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid), private.is_owner(uuid) to authenticated;

-- ---------------------------------------------------------------- what logged-in users may call

-- Create a farm; the caller becomes its owner. Returns the farm (with its invite code).
create function public.create_farm(farm_name text, my_name text default '') returns public.farms
language plpgsql security definer set search_path = '' as $$
declare
  uid  uuid := auth.uid();
  code text;
  f    public.farms;
begin
  if uid is null then raise exception 'not logged in' using errcode = '28000'; end if;
  loop
    code := private.new_invite_code();
    exit when not exists (select 1 from public.farms where invite_code = code);
  end loop;
  insert into public.farms (name, invite_code, created_by)
  values (coalesce(nullif(trim(farm_name), ''), 'Ferma'), code, uid)
  returning * into f;
  insert into public.farm_members (farm_id, user_id, role, display_name)
  values (f.id, uid, 'owner', coalesce(trim(my_name), ''));
  return f;
end $$;

-- Join a farm with its invite code; the caller becomes a worker. Joining twice is fine.
create function public.join_farm(code text, my_name text default '') returns public.farms
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  f   public.farms;
begin
  if uid is null then raise exception 'not logged in' using errcode = '28000'; end if;
  select * into f from public.farms where invite_code = upper(replace(trim(code), ' ', ''));
  if not found then raise exception 'invalid invite code' using errcode = 'P0002'; end if;
  insert into public.farm_members (farm_id, user_id, role, display_name)
  values (f.id, uid, 'worker', coalesce(trim(my_name), ''))
  on conflict (farm_id, user_id) do nothing;
  return f;
end $$;

-- Owner only: make a new invite code (the old one stops working)
create function public.reset_invite_code(f uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  code text;
begin
  if not private.is_owner(f) then raise exception 'only the owner can do this' using errcode = '42501'; end if;
  loop
    code := private.new_invite_code();
    exit when not exists (select 1 from public.farms where invite_code = code);
  end loop;
  update public.farms set invite_code = code where id = f;
  return code;
end $$;

revoke execute on function public.create_farm(text, text), public.join_farm(text, text), public.reset_invite_code(uuid) from public, anon;
grant execute on function public.create_farm(text, text), public.join_farm(text, text), public.reset_invite_code(uuid) to authenticated;
revoke execute on function public.records_touch() from public, anon, authenticated;

-- ---------------------------------------------------------------- row-level security

alter table public.farms        enable row level security;
alter table public.farm_members enable row level security;
alter table public.records      enable row level security;

-- Nobody who is not logged in gets anything. Logged-in users get only what the policies allow.
revoke all on public.farms, public.farm_members, public.records from anon;
revoke all on public.farms, public.farm_members, public.records from authenticated;
grant select on public.farms, public.farm_members, public.records to authenticated;
grant update (name) on public.farms to authenticated;                 -- owner may rename the farm
grant update (display_name), delete on public.farm_members to authenticated;
grant insert, update on public.records to authenticated;              -- upsert; no real deletes

-- farms: members see their farm; only the owner renames it
create policy "members see their farm" on public.farms
  for select to authenticated using (private.is_member(id));
create policy "owner renames the farm" on public.farms
  for update to authenticated using (private.is_owner(id)) with check (private.is_owner(id));

-- farm_members: see who else is in your farm; change your own name;
-- leave a farm yourself, or the owner removes someone
create policy "members see each other" on public.farm_members
  for select to authenticated using (private.is_member(farm_id));
create policy "change your own name" on public.farm_members
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "leave, or owner removes" on public.farm_members
  for delete to authenticated using (user_id = (select auth.uid()) or private.is_owner(farm_id));

-- records: members read and write their farm's records
create policy "members read records" on public.records
  for select to authenticated using (private.is_member(farm_id));
create policy "members add records" on public.records
  for insert to authenticated with check (private.is_member(farm_id));
create policy "members change records" on public.records
  for update to authenticated using (private.is_member(farm_id)) with check (private.is_member(farm_id));

-- ---------------------------------------------------------------- realtime

-- other phones get a message when a record changes (only for farms they are in: RLS applies)
alter publication supabase_realtime add table public.records;

-- ---------------------------------------------------------------- tidy up

-- rls_auto_enable() is Supabase's own helper that turns on RLS for new tables (an event trigger).
-- It must not be callable through the API; the event trigger keeps working without these grants.
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
