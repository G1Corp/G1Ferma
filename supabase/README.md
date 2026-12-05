# Supabase — Person 5

The database: tables `farms`, `farm_members` and `records`, and their access rules (row-level security).
See `docs/Farm-Voice-Log-Hackathon-Plan.md`, "Supabase: accounts and shared data".

- Every change to the tables or rules goes into a `.sql` file here too, so the database can be rebuilt.
- **Never commit the `service_role` key.** Only the project URL and the public (anon) key may go in the app.

- [`login.sql`](login.sql): the tables, access rules and `create_farm` / `join_farm` functions the app's login screens use (a proposal by Person 1, to review). How it plugs in: `docs/chat-integration.md`, "Person 5".
