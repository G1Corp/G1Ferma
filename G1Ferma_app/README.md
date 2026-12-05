# Ferma — farm diary / ditari i fermës

A simple app for a small cattle farm, in **Albanian and English**, with money in **denar and euro**.
It runs in the browser, can be installed on a phone like a normal app, and works without internet.

## What it does

| Tab | What you can do |
|---|---|
| **Calendar** (month + week) | Write down milkings, eggs collected, dairy made, sickness, breeding, vet visits / medicine (with what was paid), feed bought, reservations and notes. Feed added here is the same record as in the Feed tab; reservations show on the day they are for. Each kind can be shown or hidden. When a breeding date is entered, the expected calving range is worked out and drawn on the calendar automatically. |
| **Animals** | Chickens (just how many hens and roosters). Cows, bulls and calves: name, ear tag, birth date, breed, mother/father, status. Each animal has its own page with history, pregnancy and sickness status. |
| **Milk** | Liters milked per day / week / month, shown as bottles. A milking can be entered in liters or in filled bottles. Bottle size (default 1.5 L) can be changed. |
| **Eggs** | Eggs collected per day, eggs per hen, egg price, eggs in stock, egg sales. |
| **Dairy** | Products (cheese, yogurt, butter, kajmak, or your own) with unit and price, how much was made and how much milk went into it, stock of each. |
| **Sales** | One place to sell milk, eggs or dairy: buyers, what they got, payments, who owes whom, and reservations (who reserved what for which day; "Give now" turns one into a sale). A sale bigger than the stock is refused. |
| **Meat** | A slaughtered animal: full weight, meat weight, parts sold (who, kg, price per kg), price per kg of full weight and of meat weight, and a price calculator. |
| **Feed** | Feed purchases (hay, grain, straw…), cost, supplier, paid / not paid. |
| **Finances** | Income (milk, eggs, dairy, meat, other), expenses and profit per month / year / all time, added up from the other tabs, plus debts and other income/expenses. |
| **Settings** | Language, main currency, euro rate, bottle size and price, calving days, backup. |

## Try it on this computer

- Easiest: double-click `index.html`. It opens in the browser and works.
- Or run `./start.sh` (Windows: `start.bat`) and open <http://localhost:8080>.

To see it filled with example data: **Settings → "Fill with examples"** (only offered while the app is empty).
**Settings → "Delete all data"** clears it again.

## Put it on your parents' phones

A phone can only install the app from a web address (https). The folder is just static files, so any free static
host works — nothing to build, no server code, no database:

1. Upload this whole folder to a static host such as GitHub Pages, Netlify or Cloudflare Pages.
2. Open the address on the phone.
   - **Android (Chrome):** menu ⋮ → *Add to Home screen* / *Install app*.
   - **iPhone (Safari):** Share button → *Add to Home Screen*.
3. From then on it opens from the home-screen icon and works offline.

## Where the data lives — important

- Everything is saved **only on the device and browser where it was entered**. Nothing is sent anywhere.
- Two phones do **not** share data. Pick one device as the farm's device.
- The data is tied to the address the app was opened from. Data typed in while testing from `index.html` on a
  computer will not appear on the phone — move it with a backup file.
- **Backup:** *Settings → Save a copy* downloads a file (`ferma-2026-11-17.json`). *Bring back from a copy* loads it
  again, also on another device. The app shows an orange dot on Settings when the last copy is older than 30 days.
  Clearing the browser's site data or uninstalling the app deletes the data, so keep a recent copy.

## Good to know

- **Two currencies:** every amount can be entered in denar or euro. Totals are shown in the main currency
  (Settings) using the euro rate set there (default €1 = 61.5 den).
- **Calving date:** breeding date + 283 days, shown as a range of ± 7 days. Both numbers can be changed in Settings.
- **Bottles in stock** = milk milked − bottles given away. Milk used at home is not known to the app, so correct the
  number by tapping it in the Sales tab. Milk used to make cheese etc. (entered in Dairy) is also taken out. A sale of more bottles than are in stock is refused; the stock is the
  total of all milkings so far, so milk filled on earlier days can be sold later.
- **Income** counts what was sold, even if the buyer has not paid yet; unpaid amounts are listed under debts.

## For whoever maintains it

Plain HTML, CSS and JavaScript — no build step, no dependencies.

```
index.html            page shell
css/app.css           all styles (phone first, computer layout from 900px)
js/store.js           data, saving (IndexedDB), dates, money, all calculations
js/i18n.js            every text in English and Albanian
js/ui.js              icons, pop-up sheets, forms, charts
js/calendar.js …      one file per tab
sw.js                 offline support
```

After changing any file, bump `CACHE` in `sw.js` (e.g. `ferma-1.0.1`) so installed phones pick up the new version.
