# Ferma Market: customer template

The customer side of Ferma, like Wolt for local farms: a map of farms near you, filters by product, a page for each farm, a basket and an order request.

**Real farms and the example farms.** Farms that the owner publishes in the farmer app (Settings → **Ferma Market**) come from Supabase and can take real orders. The shop now shows only these real farms: the 5 demo farms are live accounts in the farmer app (see the main README). The 8 made-up example farms in `js/farms.js` are hidden (`SHOW_EXAMPLES = false`); set it to `true` to show them again with an **Example** badge (orders to them stay in the browser). The farm photos and logos (`img/farms/`) were generated with Gemini; published farms point to them with `photo_url` / `logo_url`.

**Before the customer tables exist** (`supabase-customer.sql` not run yet), the page still works: no farms (or the example farms, if `SHOW_EXAMPLES` is on), a demo login that stays in the browser.

## Run it

```sh
cd customer-template
./start.sh          # Windows: double-click start.bat
```

Open http://localhost:8090 (port 8090, so it can run next to the farmer app on 8080). Use that address, not a double-click on `index.html`: "Near me" only works on `localhost` or `https`. The map tiles come from OpenStreetMap, so it needs internet.

`index.html#farm=sharri` opens a farm's page directly.

## Files

```
customer-template/
├── index.html              page skeleton
├── css/shop.css            same colours and shapes as G1Ferma_app/css/app.css
├── js/config.js            the Supabase URL + public key (the same project as the farmer app; nothing secret)
├── js/backend.js           everything that talks to Supabase: farms, accounts, location, orders, reviews
├── js/farms.js             the example farms
├── js/shop.js              the page: map, filters, list, farm page, basket, login, location, my orders
├── img/                    the banner picture (hero-produce.png) and the example farms' photos and logos (generated with Gemini)
├── vendor/leaflet/         Leaflet 1.9.4 (the map), a local copy
├── vendor/supabase.js      the Supabase client, a copy of G1Ferma_app/js/vendor/supabase.js
├── icons/icon.svg          the Ferma cow
├── supabase-customer.sql   the database side: tables, access rules, place_order()  (NOT run yet)
└── start.sh / start.bat
```

## Turning it on (one step left)

1. **Run `supabase-customer.sql`** in Supabase → SQL Editor (it needs `supabase/schema.sql`, which is live). Then copy it into `supabase/schema.sql`. Nothing else in the code changes: the shop and the farmer app see the tables and switch on.
2. Optional: Authentication → URL Configuration → Redirect URLs: add the shop's address. Storage bucket `farm-photos` (Public) for farm photos later; the SQL already has its policies.

| Table | What | Who reads | Who writes |
|---|---|---|---|
| `farm_profiles` | name, village, address, **location (lat/lng)**, pickup hours, delivery + price, about | everyone, when `published` | the farm owner (farmer app) |
| `listings` | products and prices; `item` links one to the farm's milk, eggs or dairy product | everyone, for published farms | the farm owner |
| `customers` | name, phone, **village, address, location** | the customer; farms they ordered from | the customer |
| `orders` + `order_items` | the order, with the customer's address copied in | the customer; the farm's members | **only `place_order()`**; then the farm sets the status, the customer can cancel a request |
| `reviews` / `farm_ratings` | 1–5 stars | everyone | the customer, only for an order that is `done` |

`place_order()` reads the prices from `listings` itself, so a customer can never send their own price. Delivery needs an address or a pin.

## How it works

- **Customers:** sign up (name, phone, email, password), then set **where they are** on a map (or "Use my location"), plus village and street for delivery. Farms are sorted by distance from there. "Change" next to "Showing farms near…" moves it any time (kept in the account, or in the browser when not logged in).
- **Ordering:** basket → pickup or delivery (the farm's own delivery price) → day → send. **My orders** shows the farmer's answer (waiting, accepted, declined, picked up); a request can be cancelled; a picked-up order can be rated.
- **Farmer app** (`G1Ferma_app/js/market.js`):
  - Settings → **Ferma Market** (owner): show the farm to customers, put the **pin on the farm** (or use the phone's location), village, road, pickup hours, delivery and its price, about, and the products. Milk, eggs and the farm's dairy products are one tap, with the farm's own prices.
  - Today → **Orders from customers**: name, phone, what, when, pickup or delivery address (with a map link). **Accept** also puts it in the calendar as a normal reservation (milk, eggs, dairy), so stock and "handed over" work as always. **Decline**, and **Handed over** when it's done.
- Sign-up: customers are normal Supabase Auth accounts with no row in `farm_members`, so the farms' diaries (`records`) stay hidden from them. **Decide as a team:** any account can still call `create_farm()`.

## Putting it online

The GitHub Pages workflow only publishes `G1Ferma_app`. Either move this folder to `G1Ferma_app/shop/` (then it runs at `https://g1ferma.shop/shop/`), or add a second path to `.github/workflows/static.yml`. OpenStreetMap's tiles are fine for a demo; for real traffic, use a map tile provider (their usage policy asks heavy users to).
