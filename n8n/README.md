# n8n — Person 2

Workflow exports (`.json`) of the chat workflow: Webhook → speech-to-text (ElevenLabs) → AI → voice reply (ElevenLabs) → Respond to Webhook.

- Export the workflow here every few hours as a backup (n8n: ⋯ → Download).
- **Never commit API keys.** Keys live in n8n credentials; exports don't include them, so check before you commit.

## `ferma-chat.workflow.json`

Import: n8n → Workflows → ⋯ → Import from File.

**Only the prompt changed?** No need to re-import (which loses credentials and the voice ID): open the **AI step** Code node,
replace all of its code with [`ai-step-code.js`](ai-step-code.js), save and publish. That file is the same code as the
AI step inside `ferma-chat.workflow.json`; when you change one, update the other.

| Node | Needs |
|---|---|
| Webhook | Header Auth credential **Ferma app secret** (name `X-Ferma-Secret`, matching Ferma) |
| ElevenLabs speech-to-text / text-to-speech | Header Auth credential **ElevenLabs** (name `xi-api-key`) |
| ElevenLabs text-to-speech | Replace `PUT_VOICE_ID_HERE` in the URL with the voice ID |
| Call Gemini | Header Auth credential with name `x-goog-api-key`. Uses Gemini 3.5 Flash-Lite with the prompt and schema from `prompts/`. |

The response follows the data contract plus one extra field: `audio`, the spoken reply as a `data:audio/mpeg;base64,…` URL (or `null`). The app can play it with `new Audio(answer.audio).play()`.

Voice messages: send `multipart/form-data` with the audio file plus `lang`, `today` and `context` (as a JSON string).

Publish the workflow, then enter its production webhook URL and shared secret in Ferma under **Talk → ⚙**. Try a typed note first, then a recorded note. For a browser outside localhost, set the Webhook node's allowed origins to the app's actual origin.
