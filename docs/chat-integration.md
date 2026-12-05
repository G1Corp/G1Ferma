# Chat integration — how your part plugs into the chat

Owner: Person 1. The chat tab is `G1Ferma_app/js/chat.js`. This page says exactly what it sends, what it expects back, and what it calls, so Persons 2, 3, 4 and 5 can build against it without waiting.
The data contract itself is in [`Farm-Voice-Log-Hackathon-Plan.md`](Farm-Voice-Log-Hackathon-Plan.md#data-contract); this page adds the details the plan left open.

```
Farmer ─ types / speaks ─▶ chat.js ──POST──▶ n8n webhook (Person 2, AI by Person 3)
                             │  ◀── { transcript, reply, actions, unclear, audio? }
                             ▼
                    confirmation card ── "Yes, save" ──▶ FermaActions.apply(actions)  (Person 4, actions.js)
                                                              └─▶ Store.save() ──▶ sync.js ──▶ Supabase (Person 5)
```

## Try it now (no backend needed)

```sh
cd G1Ferma_app && ./start.sh      # open http://localhost:8080/?demo#/chat
```

The middle tab (**Talk / Fol**) is the chat. When no webhook URL is set it runs in **Test mode**, using a small fake n8n built into `chat.js` (`Chat.mock`). The fake understands liters, eggs, "sold N bottles to X" and "paid N", in English and Albanian. For anything else (kilos, meat, cheese) it asks instead of guessing. The live workflow address and secret are in `config.js`, so every device uses n8n by itself. The secret is public (anyone can read it in the app); the workflow's farm-login check is what keeps strangers out. To test against another n8n, override the address there too, or add `?mock` to force Test mode.

- `?mock`: forces test mode even if a webhook URL is set.
- `?debug`: shows the raw n8n answer under each reply. It can also be turned on in the ⚙ sheet.
- **The microphone only works on `localhost` or `https://`**, not when `index.html` is opened as a file.

## Settings: `G1Ferma_app/js/config.js`

| Key | Who fills it | Notes |
| --- | --- | --- |
| `webhookUrl` | Person 2 | Use the **production** URL (`/webhook/…`), not `/webhook-test/…`. Leave it empty to stay in test mode. |
| `webhookSecret` | Person 2 | Sent as the `X-Ferma-Secret` header (that exact name; any other name gets 403). |
| `timeoutMs` | — | 45 s by default. Voice goes through STT → AI → TTS, so it is slow. |
| `supabaseUrl`, `supabaseAnonKey` | Person 5 | Public values only. Never the `service_role` key. |

**To test against your own n8n without committing anything:** in the Chat tab, tap ⚙, then fill in the webhook address and secret. They are saved on that device only, in localStorage.

---

## Person 2: the n8n webhook

**Webhook node:** POST, *Respond: Using 'Respond to Webhook' node*. Allowed Origins (CORS): `https://g1ferma.shop,http://localhost:8080,http://127.0.0.1:8080`. The app sends custom headers, so the browser makes a CORS preflight (OPTIONS) first. n8n answers it when CORS is set on the node.

**Two checks before anything else:**
- **Secret:** the Webhook node's Header Auth checks `X-Ferma-Secret`. Missing → **401**, wrong → **403** (n8n's own answers), and the app shows "wrong secret".
- **Login:** the app sends `Authorization: Bearer <Supabase access token>` of the logged-in farmer. The node **Check login (Supabase)** asks Supabase for the user's farms with that token. No farm (or no, expired or fake token) → **401** `{"error":"login"}`, and the app shows "Log in to the farm to use the helper". So only farm members can spend the ElevenLabs and Gemini credits, even if the secret leaks (it is readable on every phone). Test mode (no webhook URL) needs no login.

### Request A: text (`Content-Type: application/json`)

```json
{
  "text": "milked 14 liters this morning, sold 6 bottles to Agim, he paid 300",
  "lang": "en",
  "today": "2026-12-05",
  "context": {
    "cows":     [{ "id": "a1", "name": "Bardha", "tag": "MK123", "type": "cow" }],
    "people":   [{ "id": "p1", "name": "Agim Krasniqi" }],
    "products": [{ "id": "cheese", "name": "Cheese", "unit": "kg" }],
    "butchers": [{ "id": "b1", "name": "Bull Murgu", "animalId": "a9", "date": "2026-11-17", "liveKg": 302, "meatKg": 180, "kgLeft": 83, "availableParts": { "ribs": ["R"], "minced": [] } }],
    "stock":    { "milkBottles": 14 },
    "currency": "MKD",
    "bottleSize": 1.5
  }
}
```

In n8n this is `{{$json.body.text}}`, `{{$json.body.context}}`, and so on.

**Two more fields, also sent every time.** They're optional for n8n: ignore them and nothing breaks.

```json
"history": [
  { "role": "user", "text": "milked 14 liters" },
  { "role": "assistant", "text": "Which cow — Bardha or Lara? [waiting for Save: Milk: 14 L]" }
],
"pending": [ { "type": "milking", "date": "2026-12-05", "liters": 14, "animalId": null } ]
```

- `history` holds the last 12 turns from the last 12 hours, oldest first. With it, the AI understands a farmer who answers "Bardha" to its own question.
  - Each assistant turn ends with what its card held and what happened to it: `[saved: …]`, `[waiting for Save: …]`, `[cancelled by the farmer: …]` or `[replaced by a correction: …]`. So the AI knows what was decided.
  - Cards still waiting from further back are added as a first turn, so they aren't forgotten.
- `pending` holds the actions of the **newest** card if it's still waiting for Save, or `[]`. With it, the farmer can correct by talking: "no, 12 liters". `replacesPrevious` retires that card.
`lang` is `sq` or `en` (the app language). `cows` includes bulls and calves, with `type` added, and only active animals.

### Request B: voice (`multipart/form-data`)

| Field | Value |
| --- | --- |
| `audio` | The recording, `voice.webm` (Chrome/Android, Opus) or `voice.m4a` (iPhone Safari) |
| `lang`, `today` | Plain text, as above |
| `context`, `history`, `pending` | **JSON strings**: parse them with `{{ JSON.parse($json.body.context) }}` and so on |

There is no `text` field. In the Webhook node, turn on **Binary Data** (property name `audio`) and pass that binary to the ElevenLabs speech-to-text HTTP Request node. The easiest way to branch: if `$binary.audio` exists, run STT, else use `body.text`.

### Response

```json
{
  "transcript": "milked 14 liters this morning, sold 6 bottles to Agim, he paid 300",
  "reply": "Saved 14 liters of milk and a sale of 6 bottles to Agim, 300 den paid.",
  "actions": [ { "type": "milking", "date": "2026-12-05", "session": "morning", "liters": 14, "animalId": null } ],
  "unclear": [],
  "audio": "<base64 mp3 from ElevenLabs, optional>",
  "audioMime": "audio/mpeg"
}
```

- `replacesPrevious: true` is **optional, added by this page**. Send it when this answer corrects the `pending` card ("no, 12 liters"). The app crosses out the old card so only the corrected one can be saved. Leave it out for a new, separate entry.
- `audio` is **optional, added by this page**, and is the spoken reply. Send base64 (`audioMime` defaults to `audio/mpeg`), or send `audioUrl` instead. The app plays it once and shows a 🔊 button to replay it. If it is missing, the app just shows the text.
- **The app is forgiving:** it also accepts `[ {…} ]`, `{ "output": {…} }` (what AI nodes often produce), and `actions`/`unclear` sent as JSON strings. Still, aim for the clean shape.
- `transcript` matters for voice: it replaces "Voice message" in the farmer's bubble so they can see what was heard.
- `reply` is shown as the bot's message. Keep it short and in the farmer's `lang`.
  - When there is a card, the app hides a reply that only repeats it.
  - It keeps a reply that asks something or has a number the card doesn't show, such as "You have 18 bottles in stock."
- `audio` plays by itself only after a voice message. After a typed one, the 🔊 button plays it.

### Errors and what the farmer sees

| n8n does | App shows |
| --- | --- |
| 401 with `{"error":"login"}` | "Log in to the farm to use the helper" |
| Other 401 / 403 | "Not allowed (wrong secret)" |
| Any other non-2xx | "The helper had a problem. Try again." + a **Try again** button (it resends the same text or audio) |
| Takes longer than `timeoutMs` | "It took too long" + Try again |
| Answer is not JSON | "The helper sent an answer the app cannot read" (turn on debug to see it) |
| Phone offline | "No internet. The rest of the app still works." |

## Person 3: the AI output

- `actions` must follow the action table in the plan. Unknown `type`s are shown in red as "Unknown" and are not a crash, but avoid them.
- **Use the `context` ids.** Match names loosely: "Agim" should match `"Agim Krasniqi"` (`p1`). Only use `newPerson: "Name"` when nobody matches. The card shows "(new)" next to new buyers so the farmer notices.
- `price: null` means "use the price from Settings". The card already shows the total that way.
- `unclear` is a list of **short questions in the farmer's language**, for example `"Which cow — Bardha or Laramane?"`. They are shown in a yellow box under the card. If there are no actions, send `unclear` (and a `reply`) and the farmer just answers in the chat.
- `date` should be `today` unless the farmer said "yesterday" and so on. Only dates other than today are shown on the card.

- **Corrections:** if the message corrects `pending` ("no", "jo", "not 14, 12", "it was Drita"), return the **full corrected list** of actions with `replacesPrevious: true`, not only the changed one.
- **Answers to your own questions:** read `history`. If the last assistant turn asked "Which cow?" and the farmer says "Bardha", complete the earlier action.

## Person 4: `actions.js`, the interface the chat calls

When the farmer taps **Yes, save**, the chat calls:

```js
const result = await window.FermaActions.apply(actions, { source: 'chat', transcript });
```

| You provide | Contract |
| --- | --- |
| `window.FermaActions.apply(actions, meta)` | `actions` is the array exactly as n8n sent it. It may be sync or `async`. Save with `Store.save()` (the chat does **not** call it). |
| Return value | `{ ok: true, undo?: function }`. If you return `undo`, the card shows an **Undo** button that calls it (it may be async). After undo the card can be saved again. |
| Failure | `throw new Error('…')` or return `{ ok: false, error: '…' }`. The farmer sees "Could not save: …" and the card stays, so they can try again or cancel. |
| `newPerson` | Create the person in `Store.state.people` (`{ id: uid(), name, phone: '', note: '' }`) and use the new id. |

**Done (`G1Ferma_app/js/actions.js`).** Each action is saved in the same shape its form would write (events, ledger, dairy, feed, misc, butchers, meatSales, reservations, stockAdj, animals, people, products, flock).
- **All or nothing:** if one line is wrong (unknown cow or buyer id, meat part already taken, more kg than is left, missing number), nothing is saved. The farmer sees why and can tap the line to fix it.
- **`undo()`** takes back exactly what that save added or changed, even if other things were saved after it.
- **Buyers:** a `newPerson` is reused if someone with that name already exists, so the same new buyer is never added twice.
- **Prices:** `price: null` uses the price from Settings or the product. `paid` becomes a payment linked to the sale, like "Paid now" in the forms.
- **Meat:** the same checks as the meat form (side, parts already taken, kg left).
- **Stock:** selling more than the app counts in stock is not blocked from the chat. A `stockCount` sets the stock to exactly the number said, even after such a sale.
- **Milking:** a milking with no `session` is a record for the whole day and is saved without one.

**Action types:** the card shows and lets the farmer edit all 21 types in `prompts/farm-log.schema.json`: milking, eggs, sale, payment, dairy, feed, expense, income, note, slaughter, meatSale, meatKept, sickness, breeding, vet, reservation, stockCount, animal, flockCount, person, product. `apply()` handles each of them. Every case in `test-data/farm-log-cases.json` shows correctly on the card.

**Before the save (what the farmer can change):** each line of the card can be tapped to edit it in a small form, or removed.
- **Fields:** amount, buyer (or cash for sales), price, date, the animal, the slaughtered animal, the meat part and side, the feed kind and unit, and so on.
- **Wrong ids:** an animal, butcher, product or buyer id the farm doesn't have is shown in red with "?". It is cleared in the form, so the farmer picks again. The chat changes only its own copy of the actions, so `apply()` always receives the final list. A buyer typed in there arrives as `newPerson`, and the chat never creates people itself. The chat also stops a second tap on Save while `apply()` is still running.

## Person 5: Supabase and `sync.js`

### Login (done by Person 1: `G1Ferma_app/js/login.js`)

Accounts switch on as soon as `config.js` has `supabaseUrl` and `supabaseAnonKey`. Without them the app opens as before, with no login and data on that phone only.

1. **Start-up:** language → **Hyr / Llogari e re** (email + password, "Harrove fjalëkalimin?") → the first time only, **Krijo një fermë** or **Bashkohu me kodin e ftesës** → the farm opens.
2. **Settings → Llogaria:** the email, the farm and role, the invite code with **Ndaje** (share), and **Dil** (log out).
3. **Offline:** if the Supabase library can't load (offline on the first open), the app opens anyway and works on the phone only.

**Set up (done by Person 5):** the database is [`supabase/schema.sql`](../supabase/schema.sql) and is live; `config.js` has the URL and the public key; "Confirm email" is off.

**Sync (done, `js/sync.js`):** defines `FermaAuth` for the screens, and after every `Store.flush()` sends the records that changed. Other members' changes arrive live and the screen updates. Offline, changes wait on the phone (they survive closing the app) and go out when the internet is back. The same record changed on two phones: the last one sent wins. Language and calendar view stay per phone; prices, currency, bottle size and breeding days are shared by the farm. Logging out sends what is waiting, then clears the farm from the phone. Once synced, "Delete all data" and "Restore" are owner only, because they change the farm for everyone. The Supabase library is a copy in `js/vendor/supabase.js` (2.120.0), so the app also opens offline.

**The interface the screens use.** `sync.js` may define its own, as a plain global or `window.FermaAuth`; otherwise login.js uses a default built on Supabase:

| `FermaAuth.` | Does |
| --- | --- |
| `session()` | `null`, or `{ user: { id, email }, farm: { id, name, inviteCode, role } \| null }` |
| `signIn(email, password)` / `signUp(email, password)` | `signUp` returns `{ needsConfirm }` |
| `resetPassword(email)`, `signOut()` | |
| `createFarm(name)` / `joinFarm(code)` | return the farm |

Errors are thrown, and the screens turn them into plain words.

**What sync.js gets:**
- **One shared client:** the Supabase client is `window.fermaSupabase`. Reuse it rather than creating a second one, so there's one login session.
- **Login:** `document` gets **`ferma:login`** (`detail = { user, farm }`) once the farm can open. Load the farm's records and start realtime there, then call `App.render(true)`.
- **Log out:** you get **`ferma:logout`**. Stop syncing there. Clearing the phone's copy is your call: the next person to log in on this phone would otherwise see the last farm until your load replaces it.
- **Current user:** `Login.state` holds `{ user, farm }`.


- `sync.js` is loaded before `login.js` and `app.js`. login.js loads the Supabase library from the CDN only when accounts are on. If you need it earlier, uncomment the `<script>` in `index.html`. Either way `sync.js` must still work when it fails to load offline (`typeof supabase === 'undefined'`).
- The chat's conversations are **not farm data**. They live in `localStorage['ferma-chat-sessions']` on the device (up to 30, 60 messages each) and must not be synced. Records saved from the chat go through `Store.save()` like any form, so your sync picks them up automatically.
- The Supabase URL and anon key go in `config.js` (`FERMA_CONFIG.supabaseUrl` / `supabaseAnonKey`).

## Shared-file changes made for the chat (Person 1)

- `index.html`: loads `config.js` first, then `actions.js`, `chat.js`, `sync.js`, `login.js`.
- `app.js`: new `chat` tab, a new home screen `today` (`js/today.js`), and a **Produce** tab (`js/produce.js`) that groups Milk, Eggs, Dairy and Meat behind one switch. Old links (`#/milk`, `#/eggs`…) open Produce on that part.
  - Phones: **Today · Produce · Talk · Sales · More**. Talk is the big round mic in the middle; on the Talk screen that button records.
  - Computer: side menu Today, Talk, Produce, Sales, Calendar, Animals, Feed, Finances, Settings.
- **Conversations:** Talk has **Conversations** (open or delete earlier ones, or delete all) and **New conversation** buttons.
  - A new conversation also starts by itself after 6 hours without talking.
  - Each conversation has its own memory: the AI only sees the open one.
  - If a card in another conversation still waits for Save, a banner links to it.
- Chat suggestions: built from the farm's own data (usual liters, regular buyers and what they take, who owes, last dairy) and from requests the farmer saved at least 3 times (numbers ignored, latest wording shown, kept in `localStorage["ferma-chat-habits"]`, not synced). One-off sentences and corrections never show. Tapping one fills the box with the first number selected, so the farmer only types the new amount.
- `ui.js`: forms fold date (when it is today), currency and the optional note under **More details**. A field can opt in or out with `advanced: true | false`.
- `i18n.js`: all `chat_*` strings plus `nav_chat`. **The Albanian wording needs a check by someone native, ideally the farmer.**
- `app.css`: a "Chat tab" section at the end.
- **Milk tab:** "Bottles we have" is the third number of the milk card. Tap it to count and correct it. It's the same number as in Sales.
- **Today:** the money sold today includes meat sales.
- `sw.js`: new files added, `CACHE` → `ferma-1.8.0`.
