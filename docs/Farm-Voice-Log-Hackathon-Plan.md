# Farm Voice Log — Hackathon Plan

We add a chat box to Ferma, the farm diary app: the farmer types or says what happened ("milked 14 liters, sold 6 bottles to Agim"), an n8n workflow understands it with ElevenLabs and AI, and the app saves it as normal Ferma records after the farmer confirms. Supabase keeps the farm's data on a server, so everyone who works on the farm logs in with their own account and sees the same data.

## Architecture

```mermaid
flowchart LR
    Farmer(["Farmer<br/>types or speaks"])

    subgraph App["Ferma app · on the phone"]
        Chat["Chat tab<br/>text box and mic button (chat.js)<br/><i>Person 1</i>"]
        Confirm["Confirmation card<br/>shows what will be saved, plays reply<br/><i>Person 1</i>"]
        Apply["Apply actions<br/>actions.js turns them into Ferma records<br/><i>Person 4</i>"]
        Data[("Ferma data (IndexedDB)<br/>offline copy on the phone; all tabs update")]
        Sync["Login and sync<br/>sync.js sends changed records, receives others' changes<br/><i>Person 5</i>"]
    end

    subgraph SB["Supabase · shared farm data"]
        Auth["Accounts<br/>login; who belongs to which farm"]
        DB[("Postgres<br/>farms, farm_members, records")]
    end

    subgraph N8N["n8n Cloud · Chat workflow"]
        Webhook["Webhook<br/>text or audio + the farm's names<br/><i>Person 2</i>"]
        STT["Speech-to-text<br/>ElevenLabs; only for voice messages<br/><i>Person 2</i>"]
        AI["Understand (AI)<br/>text → actions in the contract format<br/><i>Person 3</i>"]
        TTS["Voice reply (ElevenLabs)<br/>turns the reply text into audio<br/><i>Person 2</i>"]
        Respond["Respond to Webhook<br/>returns transcript, reply and actions<br/><i>Person 2</i>"]
    end

    Farmer --> Chat
    Chat -- message --> Webhook
    Webhook --> STT --> AI --> TTS --> Respond
    Respond -- answer --> Confirm
    Confirm --> Apply --> Data
    Data <--> Sync
    Sync -- login --> Auth
    Sync <-->|changed records, realtime| DB
```

n8n never stores farm data: it only turns a message into actions and sends them back. Nothing is saved until the farmer taps Save on the confirmation card, so an AI mistake costs one tap, not a wrong record. After that, a record from the chat is like any other record: it is saved on the phone and synced to Supabase.

The full data model is in [`ferma-uml.drawio`](ferma-uml.drawio) (open it in [draw.io](https://app.diagrams.net)).

## Components

Ferma has two backends, each with one job. **n8n** does the AI work and holds the ElevenLabs and AI keys; it stores nothing. **Supabase** stores the farm's data and the accounts; it does no AI. The app keeps a copy of the data on the phone (IndexedDB), so the rest of the app still works offline; only the chat and the sync need internet.

| Component | Runs in | Tool | What it does |
| --- | --- | --- | --- |
| Chat tab | Ferma app | new `js/chat.js` | Text box and mic button, message bubbles, and a confirmation card before anything is saved |
| Voice recording | Ferma app | browser `MediaRecorder` | Records the voice message as an audio file and sends it to n8n |
| Chat workflow | n8n Cloud | Webhook → … → Respond to Webhook | Receives the message, returns a list of actions. Stores no farm data. |
| Speech-to-text | n8n | ElevenLabs API (HTTP Request node) | Audio → text. Test Albanian and Macedonian on day one. |
| Understanding | n8n | AI node with a JSON output schema | Text + the farm's names (cows, buyers, products) → actions in the contract format |
| Apply actions | Ferma app | new `js/actions.js` | Turns each action into a normal Ferma record (milking, sale, payment…) and saves it with `Store.save()` |
| Voice reply | n8n | ElevenLabs text-to-speech | Reads the confirmation out loud: "Saved: 14 liters of milk" |
| Login | Ferma app | new `js/sync.js` + Supabase Auth | Log in, create a farm, or join one with an invite code |
| Sync | Ferma app | new `js/sync.js` + Supabase JS client | Loads the farm's records at start, sends only changed records after `Store.save()`, receives other members' changes in real time |
| Database | Supabase | Postgres with row-level security | Stores every Ferma record; each user only sees the farms they belong to |

## Data contract

Agree on this tonight: it is the one thing every part depends on. Once it is fixed, the app side and the n8n side can be built and tested separately with fake data.

**Request: app → n8n** (POST to the n8n webhook; audio sent as a file instead of `text`)

```json
{
  "text": "milked 14 liters this morning, sold 6 bottles to Agim, he paid 300",
  "lang": "sq",
  "today": "2026-12-05",
  "context": {
    "cows":     [{ "id": "a1", "name": "Bardha" }],
    "people":   [{ "id": "p1", "name": "Agim" }],
    "products": [{ "id": "cheese", "name": "Cheese", "unit": "kg" }],
    "currency": "MKD",
    "bottleSize": 1.5
  }
}
```

The context lets the AI match "Agim" to the right buyer and "Bardha" to the right cow, using the ids Ferma already has.

**Response: n8n → app**

```json
{
  "transcript": "milked 14 liters this morning, sold 6 bottles to Agim, he paid 300",
  "reply": "Saved 14 liters of milk and a sale of 6 bottles to Agim, 300 den paid.",
  "actions": [
    { "type": "milking", "date": "2026-12-05", "session": "morning", "liters": 14, "animalId": null },
    { "type": "sale", "date": "2026-12-05", "item": "milk", "qty": 6, "price": null, "cur": "MKD", "personId": "p1", "paid": 300 }
  ],
  "unclear": []
}
```

**Action types and where they are saved in Ferma**

| Action | Fields | Saved as |
| --- | --- | --- |
| `milking` | date, session, liters, animalId? | `events` with type `milking` |
| `eggs` | date, count | `events` with type `eggs` |
| `sale` | date, item (`milk`, `eggs` or a product id), qty, price?, cur, personId or newPerson, paid? | `ledger` sale, plus a `pay` entry if something was paid |
| `payment` | date, personId, amount, cur, dir (`in` / `out`) | `ledger` pay |
| `dairy` | date, productId, qty, milkUsed | `dairy` |
| `feed` | date, kind, qty, unit, total, cur, supplier, paid | `feed` |
| `expense` / `income` | date, title, amount, cur | `misc` |
| `note` | date, title | `events` with type `note` |

- **price is null:** `actions.js` uses the price from Settings (bottle, egg or product price), the same default the forms use.
- **A buyer who is not in the list:** comes back as `newPerson: "Name"`, and `actions.js` adds them to `people`.
- **unclear is not empty:** the chat asks the farmer about that part instead of guessing.

## Supabase: accounts and shared data

A farm has several people, so the data lives on a server and each person has their own account. Supabase gives us accounts, a Postgres database, access rules and realtime updates on the free tier.

**Tables**

| Table | Columns | Purpose |
| --- | --- | --- |
| `farms` | id, name, invite_code | One row per farm |
| `farm_members` | farm_id, user_id, role (`owner` / `worker`) | Who belongs to which farm |
| `records` | farm_id, collection, id, data (jsonb), updated_at, updated_by, deleted | Every Ferma record. `collection` is the list it belongs to (`animals`, `events`, `ledger`…), `data` is the record exactly as the app keeps it today |

The server doesn't need to know Ferma's data model. `Store.state` already holds lists of records that each have an `id` (`animals, events, people, ledger, stockAdj, butchers, meatSales, feed, reservations, products, dairy, misc`), plus `settings` and `flock`, which are saved as one record each.

- **One row per record, not the whole state:** if two people save at the same time, both changes survive. Saving the whole state would let the last save wipe out the other person's change.
- **When two people edit the same record, the last save wins.** That is good enough for the demo.
- **`deleted` is a flag instead of a real delete**, so other phones learn that a record was removed.
- **`updated_by`** lets the app show who logged what ("Agim logged 14 L").
- **Access rules (row-level security):** a user can only read and write `records` of farms they are a member of. Because of these rules, the Supabase public (anon) key may sit in the app.
- **Joining a farm:** the owner shares the farm's invite code; a new member logs in and enters it.

**Flow in the app**

1. Start: log in → `Store.init()` loads the farm's records from Supabase; IndexedDB stays as the offline copy.
2. Save: `Store.save()` as today → `sync.js` sends only the records that changed.
3. Realtime: changes from other members arrive and every tab updates.

The data contract with n8n does not change. The chat sends the farm's names from `Store.state` as before.

## Team split

Persons 1, 4 and 5 work inside the app, Persons 2 and 3 inside n8n. The app and n8n only meet through the data contract, and sync only meets the rest of the app through `Store`, so nobody waits for anyone else. If the team has 4 people, decide at kickoff who takes Person 5's part on top of their own. Put names in the first column.

| Person | Owns | Friday night | Delivers by Saturday 14:00 |
| --- | --- | --- | --- |
| 1 — Chat UI | Chat tab: `js/chat.js`, mic recording, message bubbles, confirmation card. Also owns the shared files (`index.html`, `app.js`, `i18n.js`, `app.css`). | Add an empty Chat tab; send a text to the webhook and show the raw answer | Chat works with text and voice against a fake n8n response |
| 2 — Voice & n8n | Webhook (with CORS on), ElevenLabs speech-to-text and the spoken reply | Webhook that echoes back what it receives; transcribe one test recording | Audio in → transcript out in Albanian and Macedonian; spoken reply |
| 3 — AI | The prompt, the JSON output schema, how `unclear` is handled | First prompt draft; 20 test sentences with the expected actions | Prompt returns valid actions for all test sentences |
| 4 — Apply & demo | `js/actions.js` (actions → Ferma records), undo, the real farmer, the pitch | `actions.js` saves a hard-coded milking and sale into the app | All action types save correctly; demo script and pitch outline |
| 5 — Accounts & sync | Supabase project, the tables and access rules (`supabase/`), `js/sync.js`: login, invite codes, sync, realtime | Supabase project with the 3 tables and access rules; log in from the app | Two accounts on the same farm see each other's records |

The best test sentences are real ones: ask your parents to say what they would normally write in the notebook and record it. If someone finishes early, they help whoever is behind, usually the prompt.

## How we work

Start from the Ferma repo: make a copy for the hackathon and add everyone. New code goes into new files, so people rarely touch the same file.

```
G1Ferma/
├── G1Ferma_app/            the Ferma app we build on (index.html, css/, js/)
│   ├── js/chat.js          NEW — chat tab and mic (Person 1)
│   ├── js/actions.js       NEW — actions → Ferma records (Person 4)
│   └── js/sync.js          NEW — login and sync with Supabase (Person 5)
├── base-template/          the original Ferma app, kept as a reference: don't edit
├── supabase/               the tables and access rules (.sql) (Person 5)
├── n8n/                    workflow exports (.json) (Person 2)
├── prompts/                the AI prompt and output schema (Person 3)
├── test-data/              test sentences, recordings, expected actions (Persons 3 and 4)
├── demo/                   demo script and pitch (Person 4)
├── docs/                   this plan and the UML diagram
└── README.md               how to run it
```

**Git rules**

1. Always `git pull` before you start, then commit small and often.
2. Work on `main`, but only in your own files. The shared files (`index.html`, `app.js`, `i18n.js`, `app.css`) belong to Person 1: send them the lines you need added.
3. Never put secret keys in the app or the repo. The app only knows the webhook URL and the Supabase project URL and public (anon) key; the ElevenLabs and AI keys live in n8n's credentials. The Supabase `service_role` key never goes in the app or the repo.
4. When you change a file the app caches, bump `CACHE` in `G1Ferma_app/sw.js`, or phones keep the old version.

**n8n**

- Person 2 owns the main n8n workspace where the chat workflow runs. If your plan lets you invite teammates, do that; otherwise Person 3 builds the AI step in their own account and exports it to the repo for Person 2 to import.
- Turn on CORS in the Webhook node (allowed origins), or the browser will block the app's requests.
- Add a simple shared secret header that the app sends and the workflow checks, so strangers can't use up your ElevenLabs credits.
- Export the workflow to `n8n/` every few hours as a backup.

**Supabase**

- Person 5 creates the Supabase project and invites the team to it.
- Every change to the tables or access rules goes into a `.sql` file in `supabase/` as well, so the database can be rebuilt.
- Turn on access rules (row-level security) on every table before the app uses it. Without them, anyone with the public key can read every farm.
- Add the app's address (localhost and the hosted address) to the allowed redirect URLs in Supabase Auth, or login links won't work.

**Staying in sync**

- One group chat and one task list (GitHub Issues or a shared checklist).
- A 5-minute check-in every 2–3 hours: what is done, what is blocking you.

## Timeline

| When | What |
| --- | --- |
| Fri 18:00–21:00 | **Kickoff and setup.** Agree on scope and the data contract; copy the repo, set up n8n, ElevenLabs and Supabase. Goal for tonight: one typed message becomes one saved record, however rough. |
| Sat 09:00–14:00 | **Build the parts.** Everyone builds their own part and tests it against the test notes. |
| **Sat 14:00** | ◆ **App and n8n joined end to end; two accounts on one farm share data** |
| Sat 14:00–23:00 | **Voice, confirmations and edge cases.** Voice messages, unclear notes and error handling; test with real voice notes from the farmer. A record saved from the chat on one phone shows up on the other. |
| **Sat 23:00** | ◆ **Full flow works live, end to end** |
| Sun 09:00–12:00 | **Polish.** Fix bugs, improve the voice replies, finish the pitch. |
| **Sun 12:00** | ◆ **Feature freeze: no new features after this** |
| Sun 12:00–14:00 | **Rehearse.** Run the demo several times; keep a phone hotspot ready. |
| **Sun 15:00** | ◆ **Live demo and judging** |

The most important checkpoint is Saturday 23:00. If the full flow does not work live by then, cut features instead of adding them.

## Stretch goals

Only after the full flow works live, in this order:

1. **Weekly voice summary:** a button in the app sends the week's totals (Ferma already calculates them) to n8n, and the farmer hears a short spoken summary.
2. **Ask questions:** "How much does Agim owe?" → the app answers from its own data and reads it out loud.
3. **Roles:** owners and workers see different things, e.g. workers log milk but don't see finances.
4. **Offline queue:** voice notes recorded without internet are kept and sent when the phone is back online.
