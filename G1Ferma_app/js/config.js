'use strict';
/* Team settings: where the app's two backends are.
   Owner: Person 1 (shared file). Persons 2 and 5: send your values, or edit only your own lines.

   Only PUBLIC values go here. This file is served to every phone, so anyone can read it:
   - n8n webhook URL + shared secret: the secret only stops strangers from using up ElevenLabs credits.
   - Supabase project URL + anon (public) key: safe because of row-level security.
   NEVER put the ElevenLabs/AI keys or the Supabase service_role key here.

   For testing against your own n8n without committing it: Chat tab → ⚙ (connection) saves an
   override on this device only (localStorage), see Chat.config() in chat.js. */

const FERMA_CONFIG = {
  // ---- n8n chat workflow (Person 2) ----
  // Public on purpose: the workflow also checks the farmer's login (only farm members get answers).
  webhookUrl: 'https://ferma.app.n8n.cloud/webhook/ferma-chat',   // production URL, not /webhook-test/
  webhookSecret: 'ferma-hack-7392',   // sent as header X-Ferma-Secret; must match n8n's "Ferma app secret". Public: the login check is the real protection
  timeoutMs: 45000,          // voice → STT → AI → TTS can take a while

  // When webhookUrl is empty the chat answers from a built-in fake n8n (chat.js, Chat.mock)
  // so the app side can be built and demoed without the backend. Force it with ?mock in the URL.

  // ---- Supabase (Person 5) ----
  supabaseUrl: 'https://zgetqztquavcpdiorxoe.supabase.co',
  supabaseAnonKey: 'sb_publishable_Rw7cWfoKO9FY53gb9s2M_A_zlAyu32f'   // the public (publishable) key: safe because of row-level security
};
