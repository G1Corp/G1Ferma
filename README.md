# G1Ferma — Farm Voice Log

Ferma is a farm diary app. For the hackathon we add a chat box: the farmer types or says what happened, an n8n workflow understands it with ElevenLabs and AI, and the app saves it as normal Ferma records after the farmer confirms. Supabase stores the farm's data so everyone on the farm shares it with their own account.

The full plan, data contract and team split: [`docs/Farm-Voice-Log-Hackathon-Plan.md`](docs/Farm-Voice-Log-Hackathon-Plan.md)
How n8n, `actions.js` and `sync.js` plug into the chat (request/response details, the `FermaActions` interface, test mode): [`docs/chat-integration.md`](docs/chat-integration.md)

## Where everyone works

```
G1Ferma/
├── G1Ferma_app/            the Ferma app we build on (index.html, css/, js/)
│   ├── js/config.js        NEW — n8n webhook URL + Supabase URL/anon key (public values only)
│   ├── js/chat.js          NEW — chat tab and mic (Person 1)
│   ├── js/actions.js       NEW — actions → Ferma records (Person 4)
│   └── js/sync.js          NEW — login and sync with Supabase (Person 5)
├── base-template/          the original Ferma app, kept as a reference: don't edit
├── customer-template/      the customer side (map, farms, orders): frontend only, not connected yet — see its README
├── supabase/               the tables and access rules (.sql) (Person 5)
├── n8n/                    workflow exports (.json) (Person 2)
├── prompts/                the AI prompt and output schema (Person 3)
├── test-data/              test sentences, recordings, expected actions (Persons 3 and 4)
├── demo/                   demo script and pitch (Person 4)
├── docs/                   the plan and the UML diagram
└── README.md               this file
```

## Run the app

```sh
cd G1Ferma_app
./start.sh          # Windows: double-click start.bat
```

Then open http://localhost:8080. Settings → "Fill with examples" gives you demo data.

## Git rules

1. Always `git pull` before you start, then commit small and often.
2. Work on `main`, but only in your own files. The shared files (`index.html`, `app.js`, `i18n.js`, `app.css`) belong to Person 1: send them the lines you need added.
3. Never put secret keys in the app or the repo. The app only knows the webhook URL and the Supabase URL and public (anon) key; the ElevenLabs and AI keys live in n8n. The Supabase `service_role` key never goes in the app or the repo.
4. When you change a file the app caches, bump `CACHE` in `G1Ferma_app/sw.js`, or phones keep the old version.
