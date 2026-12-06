-- Storefront tab (G1Ferma_app/js/storefront.js): how many of a product customers can order.
-- Run AFTER customer-template/supabase-customer.sql, in the Supabase SQL editor. Safe to run twice.
-- NOT run yet: try it on a test project first.
--
-- listings.available: how many units customers can still order (null = no limit).
-- The farmer app sends it with the product; a customer order for more is refused.
-- Without this file, the app only sends "sold out" and customers can order any amount.

alter table public.listings add column if not exists available numeric(10, 2) check (available >= 0);

create or replace function public.check_listing_available() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v numeric;
begin
  select available into v from public.listings where id = new.listing_id;
  if v is not null and new.qty > v then
    raise exception 'only % left', v using errcode = '22023';
  end if;
  return new;
end $$;

drop trigger if exists order_items_available on public.order_items;
create trigger order_items_available before insert on public.order_items
  for each row execute function public.check_listing_available();
