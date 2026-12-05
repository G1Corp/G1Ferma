# Security to-do for Supabase (Person 5, with Person 1 for the app side)

Written by Person 2 on 2026-12-05. The site now runs on **https://g1ferma.shop** with HTTPS enforced.
Already done on the n8n side: the chat webhook only answers logged-in farm members (it checks the user's
Supabase token) and only accepts browser requests from g1ferma.shop and localhost. See "What changed in
n8n" at the end.

Two jobs below. **Part A** is clicking in the dashboard (10 minutes). **Part B** changes the database rules
*and* the app together. Don't run Part B's SQL alone (see why there).

---

## Part A: Auth settings for the new domain (dashboard only)

Supabase dashboard → project `zgetqztquavcpdiorxoe` → **Authentication**.

| Where | Set to | Why |
|---|---|---|
| URL Configuration → **Site URL** | `https://g1ferma.shop` | Links in Auth emails (password reset) go here. Today they point to the default and break. |
| URL Configuration → **Redirect URLs** | add `https://g1ferma.shop/**` and `http://localhost:8080/**` | Supabase refuses to send people back to an address that isn't on this list. |
| Sign In / Providers → Email → **Minimum password length** | `8` (or more) | Stops passwords like `123456`. Chrome already warned one of us that a test password was in a data breach. |
| Same place → **Password requirements** | at least "letters and digits" | Same reason. |
| Same place → **Prevent use of leaked passwords** | on, *if our plan has it* | Blocks breached passwords (HaveIBeenPwned). Paid plans only; skip if it's greyed out. |
| Rate Limits | leave the defaults, just check they're on | Slows down password guessing. |

**Decide together: who may sign up?** "Confirm email" is off, so anyone can make an account with any
email, create a farm, and then use our AI (it costs us ElevenLabs/Gemini credits). Options:
- **For the demo (recommended):** once the team's and the farmer's accounts exist, turn off
  **Allow new users to sign up** (Sign In / Providers). The "New account" button then shows an error,
  which is fine on stage. Turn it back on if the judges should make their own account.
- **After the hackathon:** turn **Confirm email** back on.

Nothing to change in the repo for Part A.

---

## Part B: let the database enforce owner-only actions

**The problem.** `schema.sql` lets *every* member insert and update *every* record of the farm. The app
hides "Delete all data" and "Restore" from workers, but that's only the screen: anyone with a worker
account (anyone who has the invite code) can call the Supabase API directly with their login and:
1. change the farm-wide settings (prices, currency, bottle size) for everyone,
2. mark every record of the farm as deleted.

**Good news about 2:** deletes are only a flag, and the row keeps the record's last data. So a mass
delete can be undone in the SQL editor (see "Undo a mass delete" below). That makes 2 annoying, not fatal.

### B1. Settings row: owner only (SQL + app change, together)

SQL (also add it to `schema.sql` so the database can be rebuilt):

```sql
-- Only the owner may write the farm-wide settings row ('settings', 'farm').
drop policy "members add records" on public.records;
drop policy "members change records" on public.records;

create policy "members add records" on public.records
  for insert to authenticated
  with check (private.is_member(farm_id)
              and (collection <> 'settings' or private.is_owner(farm_id)));

create policy "members change records" on public.records
  for update to authenticated
  using (private.is_member(farm_id))
  with check (private.is_member(farm_id)
              and (collection <> 'settings' or private.is_owner(farm_id)));
```

**Why not the SQL alone:** today a worker *can* change prices in Settings. With only the SQL, the
worker's phone puts `settings/farm` in the outbox, the upsert is refused, and `Sync.push()` sends rows in
batches and stops at the first error. So **that worker's other changes would stop syncing too** (it retries
every 10 s forever). Before or with the SQL, the app needs:

- **sync.js (Person 5):** if the farm role isn't `owner`, don't put `settings/farm` in the outbox in
  `diff()` (and drop it if it's already there). Workers still *receive* the owner's settings as today.
- **settings.js (Person 1):** for a worker, show the farm-wide fields (currency, euro rate, bottle size,
  bottle/egg price, gestation days, due range) read-only, with a line like "Only the owner can change
  this." Language and calendar view stay editable (they're per phone).
- Also good to have in `Sync.push()`: when the error is a permission error (`42501`), report it in the
  "Shared with the farm" card instead of retrying the same batch forever.

Test: worker account changes the bottle price → field is read-only; owner changes it → worker's phone
updates; worker logs a milking → it still syncs.

### B2. Mass delete by a worker (optional, decide as a team)

Workers legitimately delete single records (a wrong milking), so a simple "workers can't delete" rule
would break normal use. Options, simplest first:

1. **Do nothing in the database for now**: deletes are recoverable (below). Fine for the demo.
2. **Only the owner can delete records someone else created.** Needs a `created_by` column set by the
   server on insert, a policy that compares it with `auth.uid()` when `deleted` becomes true, and the
   same "don't block the whole batch" fix in `Sync.push()` as in B1. Bigger change; after the hackathon.

### Undo a mass delete (SQL editor)

```sql
-- 1. Look first: what was deleted, by whom, when
select collection, id, updated_by, updated_at
from public.records
where farm_id = '<farm id>' and deleted
order by updated_at desc;

-- 2. Bring back what one user deleted after a given time
update public.records
set deleted = false
where farm_id = '<farm id>' and deleted
  and updated_by = '<user id>'
  and updated_at > '2026-12-06 10:00+01';
```

Phones pick the records up again on their next pull (within 30 s). Running this in the SQL editor
bypasses row-level security, so double-check the `where`.

---

## What changed in n8n (for reference, already done)

- The app now sends `Authorization: Bearer <the user's Supabase access token>` to the chat webhook
  (`chat.js`, `chatLoginToken()`). It's the same token sync.js already uses, refreshed by supabase-js.
- n8n asks Supabase `GET /rest/v1/farm_members?select=farm_id&limit=1` with that token. Row-level
  security only returns farms the user belongs to, so "200 and at least one row" = a logged-in farm
  member. Anything else → `401 {"error":"login"}`, and the app says "Log in to the farm to use the helper".
- So if you ever change the `farm_members` select policy, the chat login check changes with it.
- The webhook's allowed origins are `https://g1ferma.shop`, `http://localhost:8080`, `http://127.0.0.1:8080`.
  If the app moves to another address, tell Person 2.
- The `X-Ferma-Secret` header stays as a second check.
