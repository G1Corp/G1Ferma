# Supabase — Person 5

The database: tables `farms`, `farm_members` and `records`, and their access rules (row-level security).
See `docs/Farm-Voice-Log-Hackathon-Plan.md`, "Supabase: accounts and shared data".

- Every change to the tables or rules goes into a `.sql` file here too, so the database can be rebuilt.
- **Never commit the `service_role` key.** Only the project URL and the public (anon) key may go in the app.

- [`schema.sql`](schema.sql): **what is live on the project** (`zgetqztquavcpdiorxoe`): the tables `farms`, `farm_members`, `records`, the access rules (row-level security), `create_farm` / `join_farm` / `reset_invite_code`, and realtime on `records`. It replaces Person 1's draft `login.sql`, which must not be run (it would add a second `create_farm` and break the login).
- [`storefront.sql`](storefront.sql): **not run yet.** Adds `listings.available` and refuses customer orders for more than that (the Storefront tab's amounts). Run it after `customer-template/supabase-customer.sql`. Without it the app only sends "sold out".
- Auth settings (dashboard): Email login on, **Confirm email off** (sign-up is instant, no emails for the demo).
- Test accounts (owner, worker, outsider) are kept outside the repo, not in git.
- The app side is `G1Ferma_app/js/sync.js`; how it works is explained at the top of that file.
