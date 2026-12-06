-- Ferma Market (customer side): tables, access rules and place_order().
-- A STARTING POINT, NOT RUN YET. Try it on a test Supabase project first, then move it into supabase/schema.sql.
-- Needs supabase/schema.sql first (farms, farm_members, private.is_member, private.is_owner).
-- How the frontend uses it: customer-template/README.md.
--
-- farm_profiles  what a farm shows customers (one row per farm; the owner publishes it)
-- listings       what a farm sells to customers, with price
-- customers      name, phone and location of a customer account (the account itself is Supabase Auth, like the farmers')
-- orders         one order from one customer to one farm; status changes as the farmer answers
-- order_items    the products in an order, with name and price copied at order time
-- reviews        1–5 stars, only for an order that is done
-- farm_ratings   view: average stars and number of reviews per farm

-- ---------------------------------------------------------------- tables

create table public.farm_profiles (
  farm_id      uuid primary key references public.farms (id) on delete cascade,
  published    boolean not null default false,          -- customers see the farm only when true
  name         text not null default '',
  village      text not null default '',
  address      text not null default '',               -- road / directions for pickup, shown on the farm page
  about        text not null default '',
  pickup       text not null default '',               -- e.g. "Pickup every day 16:00–19:00"
  delivers     boolean not null default false,
  delivery_fee numeric(10, 2) not null default 0 check (delivery_fee >= 0),
  lat          double precision check (lat between -90 and 90),     -- where customers pick up (set on a map in the farmer app)
  lng          double precision check (lng between -180 and 180),
  photo_url    text,                                   -- public URL from the farm-photos bucket
  logo_url     text,
  since        int,                                    -- "Farming since"
  updated_at   timestamptz not null default now()
);

create table public.listings (
  id       uuid primary key default gen_random_uuid(),
  farm_id  uuid not null references public.farms (id) on delete cascade,
  type     text not null check (type in ('milk', 'dairy', 'eggs', 'meat', 'honey', 'veg')),   -- the filter chips
  name     text not null check (length(name) between 1 and 80),
  unit     text not null default '',                   -- e.g. "1.5 L bottle", "kg", "tray of 30"
  price    numeric(10, 2) not null check (price >= 0),
  sold_out boolean not null default false,
  active   boolean not null default true,              -- hide instead of delete: old orders point here
  item     text,                                       -- the farmer app's item: 'milk', 'eggs' or a dairy product id (null: meat, honey…)
  item_qty numeric(10, 2) not null default 1 check (item_qty > 0)   -- how many of that item one unit is (a tray of 30 eggs: 30)
);
create index listings_farm_idx on public.listings (farm_id);

create table public.customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name    text not null default '',
  phone   text not null default '',
  village text not null default '',                    -- where the customer is: farms nearby are measured from here
  address text not null default '',                    -- street and number, for delivery
  lat     double precision check (lat between -90 and 90),
  lng     double precision check (lng between -180 and 180)
);

create table public.orders (
  id          uuid primary key default gen_random_uuid(),
  farm_id     uuid not null references public.farms (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  status      text not null default 'requested'
              check (status in ('requested', 'accepted', 'declined', 'done', 'cancelled')),
  ship        text not null default 'pickup' check (ship in ('pickup', 'delivery')),
  day         date not null,
  total       numeric(10, 2) not null default 0,
  note        text not null default '',
  address     text not null default '',                -- copied from the customer at order time (delivery goes here)
  lat         double precision,
  lng         double precision,
  created_at  timestamptz not null default now()
);
create index orders_farm_idx on public.orders (farm_id, status);
create index orders_customer_idx on public.orders (customer_id);

create table public.order_items (
  order_id   uuid not null references public.orders (id) on delete cascade,
  listing_id uuid not null references public.listings (id),
  name       text not null,
  unit       text not null,
  price      numeric(10, 2) not null,
  qty        numeric(10, 2) not null check (qty > 0),
  primary key (order_id, listing_id)
);

create table public.reviews (
  order_id    uuid primary key references public.orders (id) on delete cascade,   -- one review per order
  farm_id     uuid not null references public.farms (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  stars       int not null check (stars between 1 and 5),
  body        text not null default '' check (length(body) <= 1000),
  created_at  timestamptz not null default now()
);
create index reviews_farm_idx on public.reviews (farm_id);

create view public.farm_ratings with (security_invoker = on) as
  select farm_id, round(avg(stars)::numeric, 1) as rating, count(*) as reviews
  from public.reviews
  group by farm_id;

-- ---------------------------------------------------------------- place an order (the only way to create one)
-- Prices come from listings here, never from the phone, so a customer can't choose their own price.

create function public.place_order(p_farm uuid, p_items jsonb, p_ship text default 'pickup',
                                   p_day date default current_date, p_note text default '')
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid      uuid := auth.uid();
  prof     public.farm_profiles;
  v_order  uuid;
  v_item   jsonb;
  v_list   public.listings;
  v_qty    numeric;
  v_total  numeric := 0;
  cust     public.customers;
begin
  if uid is null then raise exception 'not logged in' using errcode = '28000'; end if;

  select * into prof from public.farm_profiles where farm_id = p_farm and published;
  if not found then raise exception 'farm not found' using errcode = 'P0002'; end if;
  if p_ship not in ('pickup', 'delivery') or (p_ship = 'delivery' and not prof.delivers) then
    raise exception 'this farm does not deliver' using errcode = '22023';
  end if;
  if p_day < current_date or p_day > current_date + 14 then
    raise exception 'pick a day in the next two weeks' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'empty basket' using errcode = '22023';
  end if;

  select * into cust from public.customers where user_id = uid;
  if p_ship = 'delivery' and coalesce(trim(cust.address), '') = '' and cust.lat is null then
    raise exception 'add your address for delivery' using errcode = '22023';
  end if;

  insert into public.orders (farm_id, customer_id, ship, day, note, address, lat, lng)
  values (p_farm, uid, p_ship, p_day, left(coalesce(p_note, ''), 500),
          concat_ws(', ', nullif(trim(cust.address), ''), nullif(trim(cust.village), '')), cust.lat, cust.lng)
  returning id into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_list from public.listings
    where id = (v_item ->> 'listing_id')::uuid and farm_id = p_farm and active and not sold_out;
    if not found then raise exception 'a product is no longer available' using errcode = 'P0002'; end if;
    v_qty := (v_item ->> 'qty')::numeric;
    if v_qty is null or v_qty <= 0 or v_qty > 1000 then raise exception 'bad amount' using errcode = '22023'; end if;
    insert into public.order_items (order_id, listing_id, name, unit, price, qty)
    values (v_order, v_list.id, v_list.name, v_list.unit, v_list.price, v_qty);
    v_total := v_total + v_list.price * v_qty;
  end loop;

  if p_ship = 'delivery' then v_total := v_total + prof.delivery_fee; end if;
  update public.orders set total = v_total where id = v_order;
  return v_order;
end $$;

revoke execute on function public.place_order(uuid, jsonb, text, date, text) from public, anon;
grant execute on function public.place_order(uuid, jsonb, text, date, text) to authenticated;

-- ---------------------------------------------------------------- row-level security

alter table public.farm_profiles enable row level security;
alter table public.listings      enable row level security;
alter table public.customers     enable row level security;
alter table public.orders        enable row level security;
alter table public.order_items   enable row level security;
alter table public.reviews       enable row level security;

-- Supabase gives anon/authenticated everything on new tables by default: take it back, then grant only what is needed.
revoke all on public.farm_profiles, public.listings, public.customers, public.orders, public.order_items, public.reviews,
  public.farm_ratings from anon, authenticated;

-- Browsing works without an account: published farms, their active listings, reviews and ratings.
grant select on public.farm_profiles, public.listings, public.reviews, public.farm_ratings to anon, authenticated;

create policy "anyone sees published farms" on public.farm_profiles
  for select to anon, authenticated using (published);
create policy "members see their own profile" on public.farm_profiles
  for select to authenticated using (private.is_member(farm_id));
grant insert, update on public.farm_profiles to authenticated;
create policy "owner creates the profile" on public.farm_profiles
  for insert to authenticated with check (private.is_owner(farm_id));
create policy "owner edits the profile" on public.farm_profiles
  for update to authenticated using (private.is_owner(farm_id)) with check (private.is_owner(farm_id));

create policy "anyone sees listings of published farms" on public.listings
  for select to anon, authenticated
  using (active and exists (select 1 from public.farm_profiles p where p.farm_id = listings.farm_id and p.published));
create policy "members see their listings" on public.listings
  for select to authenticated using (private.is_member(farm_id));
grant insert, update on public.listings to authenticated;
create policy "owner adds listings" on public.listings
  for insert to authenticated with check (private.is_owner(farm_id));
create policy "owner edits listings" on public.listings
  for update to authenticated using (private.is_owner(farm_id)) with check (private.is_owner(farm_id));

-- customers: your own row; a farm sees the customers who ordered from it (name and phone for pickup)
grant select, insert, update on public.customers to authenticated;
create policy "own customer row" on public.customers
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "farms see their customers" on public.customers
  for select to authenticated
  using (exists (select 1 from public.orders o where o.customer_id = customers.user_id and private.is_member(o.farm_id)));

-- orders: created only by place_order(); the farm answers, the customer can cancel while it is still a request
grant select on public.orders, public.order_items to authenticated;
grant update (status) on public.orders to authenticated;
create policy "customer sees own orders" on public.orders
  for select to authenticated using (customer_id = (select auth.uid()));
create policy "farm sees its orders" on public.orders
  for select to authenticated using (private.is_member(farm_id));
create policy "farm answers orders" on public.orders
  for update to authenticated
  using (private.is_member(farm_id))
  with check (private.is_member(farm_id) and status in ('accepted', 'declined', 'done'));
create policy "customer cancels a request" on public.orders
  for update to authenticated
  using (customer_id = (select auth.uid()) and status = 'requested')
  with check (customer_id = (select auth.uid()) and status = 'cancelled');

create policy "see items of orders you can see" on public.order_items
  for select to authenticated using (exists (select 1 from public.orders o where o.id = order_items.order_id));

-- reviews: everyone reads; only the customer of a done order writes one
create policy "anyone reads reviews" on public.reviews
  for select to anon, authenticated using (true);
grant insert on public.reviews to authenticated;
create policy "customer reviews a done order" on public.reviews
  for insert to authenticated
  with check (customer_id = (select auth.uid()) and exists (
    select 1 from public.orders o
    where o.id = reviews.order_id and o.customer_id = (select auth.uid()) and o.farm_id = reviews.farm_id and o.status = 'done'));

-- ---------------------------------------------------------------- farm photos
-- Storage → New bucket "farm-photos", Public. Files go in a folder named after the farm id: <farm_id>/photo.jpg
create policy "owner uploads farm photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'farm-photos' and private.is_owner(((storage.foldername(name))[1])::uuid));
create policy "owner replaces farm photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'farm-photos' and private.is_owner(((storage.foldername(name))[1])::uuid));
