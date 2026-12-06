# Ferma Market: customer template

The customer side of Ferma, like Wolt for local farms: a map of farms near you, filters by product, a page for each farm, a basket and an order request. **Frontend only.** It is not connected to Supabase, n8n or the farmer app, and it is not deployed (`.github/workflows/static.yml` only publishes `G1Ferma_app`).

Everything you see is example data: the 8 farms around Tetovo, prices, ratings and reviews are made up. The login only remembers a name in the browser, and orders are never sent.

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
├── js/farms.js             the example farms (replaced by Supabase in step 3)
├── js/shop.js              everything else: map, filters, list, farm page, basket, login, language
├── vendor/leaflet/         Leaflet 1.9.4 (the map), a local copy
├── icons/icon.svg          the Ferma cow
├── supabase-customer.sql   the database side: tables, access rules, place_order()  (NOT run yet)
└── start.sh / start.bat
```

In `js/shop.js`, search for **`BACKEND`**: the five places to change are marked 1–5, matching the steps below.

## Connect it to Supabase

The shop uses **the same Supabase project as the farmer app** (`G1Ferma_app/js/config.js`). Customers get normal Supabase Auth accounts, like farmers, but with no row in `farm_members`, so row-level security already hides every farm's diary (`records`) from them. If the n8n login check comes back, it refuses them too.

### 1. Database

1. Read `supabase-customer.sql` and run it **on a test project first**: it was written against `supabase/schema.sql` but never run. When it works, add it to `supabase/schema.sql`.
2. Storage → New bucket **`farm-photos`**, Public. Photos go in `<farm_id>/photo.jpg` (the policies at the end of the SQL let only the owner upload).
3. Authentication → URL Configuration → Redirect URLs: add the address the shop will run at (e.g. `http://localhost:8090/**`).

What the SQL gives you:

| Table | Who reads | Who writes |
|---|---|---|
| `farm_profiles` | everyone, when `published` | the farm owner |
| `listings` | everyone, for published farms | the farm owner |
| `customers` | the customer; farms they ordered from | the customer |
| `orders` + `order_items` | the customer; the farm's members | **only `place_order()`**; then the farm sets the status, the customer can cancel a request |
| `reviews` / `farm_ratings` | everyone | the customer, only for an order that is `done` |

`place_order()` reads the prices from `listings` itself, so a customer can never send their own price.

### 2. Load the Supabase client

Copy `G1Ferma_app/js/vendor/supabase.js` to `customer-template/vendor/`, and make `customer-template/js/config.js` with the two Supabase lines from `G1Ferma_app/js/config.js` (URL and the public anon key, nothing else). Then in `index.html`, before `js/farms.js`:

```html
<script src="vendor/supabase.js"></script>
<script src="js/config.js"></script>
```

At the top of `js/shop.js`:

```js
const sb = supabase.createClient(FERMA_CONFIG.supabaseUrl, FERMA_CONFIG.supabaseAnonKey);
```

### 3. Farms from the database (BACKEND 1)

In `js/farms.js` change `const FARMS = [ ... ]` to `let FARMS = [];` (keep `TYPES` and `DEFAULT_HOME`). Add this to `shop.js` and turn it into the same shape the page already uses:

```js
async function loadFarms() {
  const [p, l, r] = await Promise.all([
    sb.from('farm_profiles').select('*').eq('published', true),
    sb.from('listings').select('*').eq('active', true),
    sb.from('farm_ratings').select('*')
  ]);
  const err = p.error || l.error || r.error;
  if (err) throw err;
  const rate = Object.fromEntries(r.data.map(x => [x.farm_id, x]));
  FARMS = p.data.filter(f => f.lat != null && f.lng != null).map(f => ({
    id: f.farm_id, name: f.name, village: f.village, lat: f.lat, lng: f.lng,
    about: f.about, pickup: f.pickup, delivers: f.delivers, since: f.since || '',
    rating: Number(rate[f.farm_id]?.rating || 0), reviews: rate[f.farm_id]?.reviews || 0,
    photo: f.photo_url,
    art: { sky: '#cfe6f5', hills: ['#7fb069', '#5a8f4e'], building: 'barn', roof: '#b5523b', extra: 'cows' },  // drawing when there is no photo
    products: l.data.filter(x => x.farm_id === f.farm_id)
      .map(x => ({ id: x.id, type: x.type, name: x.name, unit: x.unit, price: Number(x.price), soldOut: x.sold_out }))
  })).filter(f => f.products.length);   // a farm with nothing to sell isn't shown (the map pin needs a product)
}
```

Plain text works where the example data has `{ en, sq }` (`tx()` in shop.js accepts both). Then:

- **Start:** the lines after the `start` comment at the very end of `shop.js` run straight away. Wrap them: `loadFarms().then(() => { ...the same lines... }).catch(e => toast(e.message));`
- **Photos:** at the top of `farmArt(f)`, add `if (f.photo) return '<img src="' + esc(f.photo) + '" alt="" style="width:100%;height:100%;object-fit:cover">';`
- **No reviews yet:** a new farm has rating 0. Show "New" instead of "0.0" where `renderList()`, `pinHtml()` and `openFarm()` print `f.rating`.

### 4. Log in and sign up (BACKEND 2)

Replace the body of `doLogin(form)` (make it `async`):

```js
const fd = new FormData(form), mode = st.sheet.mode;
const email = (fd.get('email') || '').trim(), password = fd.get('password') || '';
const name = (fd.get('name') || '').trim(), phone = (fd.get('phone') || '').trim();
const res = mode === 'signup'
  ? await sb.auth.signUp({ email, password, options: { data: { name, phone } } })
  : await sb.auth.signInWithPassword({ email, password });
if (res.error) return toast(res.error.message);
if (mode === 'signup') await sb.from('customers').upsert({ user_id: res.data.user.id, name, phone });
const { data: c } = await sb.from('customers').select('name').eq('user_id', res.data.user.id).maybeSingle();
st.user = { name: (c && c.name) || email.split('@')[0], email };
renderStatic();
if (st.sheet && st.sheet.after === 'cart') return openCart();
closeSheet();
```

- On start, restore the login with `sb.auth.getSession()` instead of `localStorage 'fm.user'`.
- Log out (`case 'logout'` in the click handler): `await sb.auth.signOut()`.
- Remove the "Demo login" note in `openLogin()`.
- If "Confirm email" is on in Supabase, `signUp` returns no session, so the `customers` upsert fails. In that case, create the row on the first login instead.
- **Decide as a team:** customers need sign-up turned on. Then anyone with an account can also call `create_farm()` and become a farmer, and use the AI chat. Either accept that, or limit who can create farms.

### 5. Send the order (BACKEND 3)

In `sendOrder()` (make it `async`), replace the `localStorage` part:

```js
const d = new Date(); d.setDate(d.getDate() + st.day);
const { error } = await sb.rpc('place_order', {
  p_farm: c.f.id,
  p_items: c.lines.map(l => ({ listing_id: l.p.id, qty: l.q })),
  p_ship: st.ship,
  p_day: d.toLocaleDateString('sv'),   // YYYY-MM-DD in local time (toISOString would use UTC)
  p_note: ''
});
if (error) return toast(error.message);
```

Remove the "Demo: nothing was sent" note from the confirmation.

### 6. My orders (BACKEND 4) and reviews (BACKEND 5)

```js
const { data } = await sb.from('orders')
  .select('id, farm_id, status, day, total, order_items(name, qty)')
  .order('created_at', { ascending: false }).limit(20);
```

Show the farm name with `byId(o.farm_id)`. The status (`requested`, `accepted`, `declined`, `done`, `cancelled`) needs a word in both languages in `W` (`waiting` already exists for `requested`).

Reviews of a farm: `sb.from('reviews').select('stars, body, created_at').eq('farm_id', id).order('created_at', { ascending: false }).limit(5)`. Show them instead of `REVIEWS`, and add a "Rate this farm" button to orders that are `done` (insert into `reviews`).

## What the farmer app needs (not in this template)

Customers can only order once a farm has published something, so the farmer app (`G1Ferma_app`) needs:

1. **A "Shop" card in Settings** (owner only): publish on/off, about, pickup hours, delivers + fee, village and pin on the map, photo, and the list of products with prices (`farm_profiles` and `listings`).
2. **New orders on Today:** `orders` with `status = 'requested'` for this farm, with Accept / Decline (update `status`). On Accept, also create a normal Ferma **reservation** for that day, so the order shows in the Calendar and the stock. Handing it over is then the normal sale, and the order becomes `done`.
3. Optional: Supabase Realtime on `orders`, so new orders appear without a reload.

## Putting it online

The GitHub Pages workflow only publishes `G1Ferma_app`. Either move this folder to `G1Ferma_app/shop/` (then it runs at `https://g1ferma.shop/shop/`), or add a second path to `.github/workflows/static.yml`. OpenStreetMap's tiles are fine for a demo; for real traffic, use a map tile provider (their usage policy asks heavy users to).
