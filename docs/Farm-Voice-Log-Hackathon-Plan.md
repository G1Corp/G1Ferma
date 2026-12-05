# Farm Voice Log — Hackathon Plan

We add a chat box to Ferma, the farm diary app: the farmer types or says what happened ("milked 14 liters, sold 6 bottles to Agim"), an n8n workflow understands it with ElevenLabs and AI, and the app saves it as normal Ferma records after the farmer confirms.

## Architecture

```mermaid
flowchart LR
    Farmer(["Farmer<br/>types or speaks"])

    subgraph App["Ferma app · on the phone"]
        Chat["Chat tab<br/>text box and mic button (chat.js)<br/><i>Person 1</i>"]
        Confirm["Confirmation card<br/>shows what will be saved, plays reply<br/><i>Person 1</i>"]
        Apply["Apply actions<br/>actions.js turns them into Ferma records<br/><i>Person 4</i>"]
        Data[("Ferma data (IndexedDB)<br/>stays on the phone; all tabs update")]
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
```

n8n never stores farm data: it only turns a message into actions and sends them back. Nothing is saved until the farmer taps Save on the confirmation card, so an AI mistake costs one tap, not a wrong record.

The full data model is in [`ferma-uml.drawio`](ferma-uml.drawio) (open it in [draw.io](https://app.diagrams.net)).

## Components

Ferma has no server and keeps all data on the phone, so n8n becomes its only backend: it holds the API keys and does the AI work, and the app stays the place where the data lives. The rest of the app still works offline; only the chat needs internet.

| Component | Runs in | Tool | What it does |
| --- | --- | --- | --- |
| Chat tab | Ferma app | new `js/chat.js` | Text box and mic button, message bubbles, and a confirmation card before anything is saved |
| Voice recording | Ferma app | browser `MediaRecorder` | Records the voice message as an audio file and sends it to n8n |
| Chat workflow | n8n Cloud | Webhook → … → Respond to Webhook | Receives the message, returns a list of actions. Stores no farm data. |
| Speech-to-text | n8n | ElevenLabs API (HTTP Request node) | Audio → text. Test Albanian and Macedonian on day one. |
| Understanding | n8n | AI node with a JSON output schema | Text + the farm's names (cows, buyers, products) → actions in the contract format |
| Apply actions | Ferma app | new `js/actions.js` | Turns each action into a normal Ferma record (milking, sale, payment…) and saves it with `Store.save()` |
| Voice reply | n8n | ElevenLabs text-to-speech | Reads the confirmation out loud: "Saved: 14 liters of milk" |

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

## Team split

Persons 1 and 4 work inside the app, Persons 2 and 3 inside n8n. The two sides only meet through the data contract, so nobody waits for anyone else. Put names in the first column.

| Person | Owns | Friday night | Delivers by Saturday 14:00 |
| --- | --- | --- | --- |
| 1 — Chat UI | Chat tab: `js/chat.js`, mic recording, message bubbles, confirmation card. Also owns the shared files (`index.html`, `app.js`, `i18n.js`, `app.css`). | Add an empty Chat tab; send a text to the webhook and show the raw answer | Chat works with text and voice against a fake n8n response |
| 2 — Voice & n8n | Webhook (with CORS on), ElevenLabs speech-to-text and the spoken reply | Webhook that echoes back what it receives; transcribe one test recording | Audio in → transcript out in Albanian and Macedonian; spoken reply |
| 3 — AI | The prompt, the JSON output schema, how `unclear` is handled | First prompt draft; 20 test sentences with the expected actions | Prompt returns valid actions for all test sentences |
| 4 — Apply & demo | `js/actions.js` (actions → Ferma records), undo, the real farmer, the pitch | `actions.js` saves a hard-coded milking and sale into the app | All action types save correctly; demo script and pitch outline |

The best test sentences are real ones: ask your parents to say what they would normally write in the notebook and record it. If someone finishes early, they help whoever is behind, usually the prompt.

## How we work

Start from the Ferma repo: make a copy for the hackathon and add everyone. New code goes into new files, so people rarely touch the same file.

```
G1Ferma/
├── index.html, css/, js/   the existing Ferma app
│   ├── js/chat.js          NEW — chat tab and mic (Person 1)
│   └── js/actions.js       NEW — actions → Ferma records (Person 4)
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
3. Never put API keys in the app or the repo. The app only knows the webhook URL; the ElevenLabs and AI keys live in n8n's credentials.
4. When you change a file the app caches, bump `CACHE` in `sw.js`, or phones keep the old version.

**n8n**

- Person 2 owns the main n8n workspace where the chat workflow runs. If your plan lets you invite teammates, do that; otherwise Person 3 builds the AI step in their own account and exports it to the repo for Person 2 to import.
- Turn on CORS in the Webhook node (allowed origins), or the browser will block the app's requests.
- Add a simple shared secret header that the app sends and the workflow checks, so strangers can't use up your ElevenLabs credits.
- Export the workflow to `n8n/` every few hours as a backup.

**Staying in sync**

- One group chat and one task list (GitHub Issues or a shared checklist).
- A 5-minute check-in every 2–3 hours: what is done, what is blocking you.

## Timeline

| When | What |
| --- | --- |
| Fri 18:00–21:00 | **Kickoff and setup.** Agree on scope and the data contract; copy the repo, set up n8n and ElevenLabs. Goal for tonight: one typed message becomes one saved record, however rough. |
| Sat 09:00–14:00 | **Build the parts.** Everyone builds their own part and tests it against the test notes. |
| **Sat 14:00** | ◆ **App and n8n joined end to end** |
| Sat 14:00–23:00 | **Voice, confirmations and edge cases.** Voice messages, unclear notes and error handling; test with real voice notes from the farmer. |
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
3. **Offline queue:** voice notes recorded without internet are kept and sent when the phone is back online.
