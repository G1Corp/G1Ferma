# n8n — Person 2

Workflow exports (`.json`) of the chat workflow: Webhook → speech-to-text (ElevenLabs) → AI → voice reply (ElevenLabs) → Respond to Webhook.

- Export the workflow here every few hours as a backup (n8n: ⋯ → Download).
- **Never commit API keys.** Keys live in n8n credentials; exports don't include them, so check before you commit.

## `ferma-chat.workflow.json`

Import: n8n → Workflows → ⋯ → Import from File.

| Node | Needs |
|---|---|
| Webhook | Header Auth credential **Ferma app secret** (name `X-Ferma-Secret`, matching Ferma). Allowed origins: `https://g1ferma.shop`, `http://localhost:8080`, `http://127.0.0.1:8080` |
| Check login (Supabase) | Nothing: it uses the public Supabase URL and key (same as `config.js`) and the farmer's own login token from the app. Not a farm member → `401 {"error":"login"}` |
| ElevenLabs speech-to-text / text-to-speech | Header Auth credential **ElevenLabs** (name `xi-api-key`) |
| ElevenLabs text-to-speech | Replace `PUT_VOICE_ID_HERE` in the URL with the voice ID |
| Call Gemini | Header Auth credential with name `x-goog-api-key`. Uses Gemini 3.5 Flash-Lite with the prompt and schema from `prompts/`. |

The response follows the data contract plus one extra field: `audio`, the spoken reply as a `data:audio/mpeg;base64,…` URL (or `null`). The app can play it with `new Audio(answer.audio).play()`.

Voice messages: send `multipart/form-data` with the audio file plus `lang`, `today` and `context` (as a JSON string).

Publish the workflow, then enter its production webhook URL and shared secret in Ferma under **Talk → ⚙**. Try a typed note first, then a recorded note. For a browser outside localhost, set the Webhook node's allowed origins to the app's actual origin.
