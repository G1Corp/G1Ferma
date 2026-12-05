# n8n — Person 2

Workflow exports (`.json`) of the chat workflow: Webhook → speech-to-text (ElevenLabs) → AI → voice reply (ElevenLabs) → Respond to Webhook.

- Export the workflow here every few hours as a backup (n8n: ⋯ → Download).
- **Never commit API keys.** Keys live in n8n credentials; exports don't include them, so check before you commit.
