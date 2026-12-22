# MezTap Supabase Backend

| Field | Value |
| --- | --- |
| Document | Supabase Backend Guide |
| Version | 1.0 |
| Status | Project connected through Vercel, schema not yet applied, 22 December 2026 |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](../docs/BLUEPRINT.md), [PRD](../docs/PRD.md), [Architecture](../docs/ARCHITECTURE.md), [Security](../docs/SECURITY.md), [Decisions](../docs/DECISIONS.md), [README](../README.md) |

## Contents

1. Current status
2. What is in this folder
3. Environment variables the app needs
4. How to apply the schema later
5. Seed guidance
6. Checking tenant isolation after applying
7. Rules that never change
8. Change log

## 1. Current status

A Supabase project was connected to the Vercel project through the Vercel integration on 22 December 2026, and the integration environment variables are present in Vercel. Nothing in this folder has been applied to that database yet, and no outlet, user, or seed data exists on the server. Until the schema is applied and `VITE_OUTLET_ID` is set, the app runs in local-only mode and demo outlet mode, described in [Architecture](../docs/ARCHITECTURE.md).

This folder is the backend as code, ready for that decision. It costs nothing, touches no account, and can be reviewed line by line before it ever runs.

## 2. What is in this folder

| Path | Purpose |
| --- | --- |
| `migrations/0001_init.sql` | The complete Phase 1 Postgres schema: tables, indexes, triggers, Row Level Security policies |

The migration creates 15 tables:

| Table | Holds |
| --- | --- |
| `outlets` | Tenant root, one row per outlet, tax and service charge configuration |
| `outlet_members` | Which signed-in users belong to which outlet, with role |
| `staff` | Staff PIN identities, salted PIN hashes only |
| `categories`, `menu_items`, `item_variants`, `item_modifiers` | The menu, prices in integer paisa |
| `cafe_tables` | Physical tables, state derived from open orders |
| `orders`, `order_lines` | Orders and bills with price snapshots, append-only in effect |
| `payments` | Append-only payments, refunds and corrections as new rows |
| `expenses` | Day expenses for Hisaab |
| `audit_entries` | Append-only audit trail for discounts, voids, price changes |
| `day_closes` | Day closing records, corrected by new rows, never edited |
| `sync_events` | Idempotent sync inbox, client UUID primary key |

Design rules the schema enforces in the database, not only in app code:

- Every business table carries `outlet_id`. Row Level Security lets a member access only rows of outlets they belong to, with narrower policies for payments, expenses, audit, and day closes.
- Composite foreign keys of the form `(outlet_id, parent_id)` stop a row in one outlet pointing at a parent row in another outlet.
- Money columns are integer paisa. Rates are integer basis points, where 10000 is 100 percent.
- Primary keys are client-generated UUIDs, so offline records sync without duplicates.
- Payments, audit entries, and day closes have no update or delete policy and are blocked by trigger. Orders freeze their money fields once paid or voided. No business row can be deleted through the API.
- `updated_at` triggers run on every table, and `outlet_id` can never change after insert.

## 3. Environment variables the app needs

The app reads exactly three variables for the Supabase adapter. All three are safe to ship in the browser bundle, because Row Level Security, not secrecy of these values, is what protects outlet data.

| Variable | Value | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | The project URL, for example `https://your-project-ref.supabase.co` | From Project Settings, API, in the Supabase dashboard |
| `VITE_SUPABASE_ANON_KEY` | The anon public key | Public by design. It grants nothing on its own, because no policy is given to the anon role and every table requires a signed-in outlet member |
| `VITE_OUTLET_ID` | The UUID of the outlet this deployment serves | Lets a single-outlet pilot deployment pin its outlet. The signed-in user must still be a member of that outlet or RLS returns nothing |

Rules:

- If any of the three is missing, the app runs in local-only mode. That is the current state and a supported mode, not an error.
- Real values go in a local `.env` file that is never committed. The repository carries `.env.example` with empty placeholders only.
- The service role key is never an app variable. It bypasses Row Level Security completely, so it must never appear in client code, in `.env.example`, in this repository, or in a screenshot. It belongs only in a trusted server environment, which Phase 1 does not have.
- Database passwords, connection strings, and JWT secrets follow the same rule: dashboard and password manager only, never the repository.

See [Security](../docs/SECURITY.md) section 5 for the full secrets handling rules.

## 4. How to apply the schema later

This is a deliberate manual sequence for the owner, after the decision to create a project. It is written down now so applying is boring later. Nothing here has been done yet.

1. Create the Supabase project in the owner's own Supabase account, in a region close to Pakistan, on the free tier for the pilot. Note the honest constraint from the Blueprint: free tiers can pause under quota, which is acceptable for a pilot and not for paying outlets.
2. Open the SQL editor in the dashboard, paste the full contents of `migrations/0001_init.sql`, and run it once. The file runs inside a transaction, so a failure leaves no half-created schema. Alternatively, use the Supabase CLI migration flow with this folder, which keeps the same file as the source of truth.
3. Confirm the 15 tables exist and that Row Level Security shows as enabled on every one of them. A table without RLS is a stop sign: do not put real data in until it is fixed.
4. In Authentication settings, enable the sign-in method the owner account will use, and turn off public sign-ups if the pilot does not need them. Staff never get Auth accounts, they use PINs.
5. Create the owner Auth user, then insert the first `outlets` row with `created_by` set to that user, then the owner row in `outlet_members`. The policies allow exactly this bootstrap order and no other shortcut.
6. Put `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_OUTLET_ID` in the app environment, locally in `.env` and on the host in its environment settings. Restart or redeploy the app.
7. Run the isolation checks in section 6 with a second test outlet before any real outlet data goes in.
8. Record the project creation, region, plan, and date in [Decisions](../docs/DECISIONS.md) in the same commit as any configuration change. The project reference and keys themselves stay out of the repository.

Later schema changes are new numbered files, for example `0002_...sql`, never edits to `0001_init.sql` after it has been applied anywhere. Each migration updates the documentation in the same commit, per the Blueprint documentation standard.

## 5. Seed guidance

There is no seed file, on purpose. A real outlet's menu, tables, and staff come from the setup wizard, not from SQL. Guidance for the first real data:

- Seed through the app wherever possible. Setup wizard data exercises the same code paths a pilot outlet will use, so a broken policy shows up immediately instead of at the counter.
- If a demo outlet is needed on the server, create it as its own outlet row with its own membership, clearly named as demo. Never mix demo rows into a real outlet, and never give a real outlet membership to a demo login.
- Menu prices are integer paisa. Rs 250 is `25000`. A seed row with `250` is a Rs 2.50 item, and the database will faithfully bill it.
- Tax rates are basis points and start at zero in the schema. Set them per outlet in setup from verified provincial rates at launch, never by editing defaults in SQL.
- Staff rows are created with a salted slow PIN hash produced by the app, never with a plain PIN typed into SQL. If a hash is not available, do not create the staff row.
- Do not seed payments, orders, or audit entries to make a dashboard look alive. Demo mode in the app covers demos. Seeded money rows would corrupt the append-only record the owner trusts.
- Every seeded row carries the correct `outlet_id`. A row inserted with the service role bypasses RLS, so a wrong `outlet_id` in a manual seed is exactly the leak RLS exists to prevent.

## 6. Checking tenant isolation after applying

After applying, verify table-level grants for the `authenticated` role before assuming the app can read and write. The migration relies on Supabase default privileges for tables created in `public` and grants only the three RLS helper functions explicitly. The migration is not idempotent, so do not re-run it expecting a clean second pass.

Before real data, prove isolation with two test outlets and two test users, each a member of only one outlet:

1. As user A, select from every table. Only outlet A rows come back, including when the query asks for outlet B rows by id.
2. As user A, try to insert an order with outlet B's `outlet_id`. The insert is rejected.
3. As user A, try to insert an order line pointing at a menu item of outlet B. The composite foreign key rejects it.
4. Signed out, with only the anon key, select from every table. Nothing comes back.
5. As a waiter-role member, select from `payments`, `expenses`, `audit_entries`, and `day_closes`. Nothing comes back, and inserts are rejected.
6. Try to update or delete a payment, an audit entry, and a day close. Each attempt fails. Insert a correction row instead and confirm both rows remain.
7. Pay an order, then try to change its `total_paisa`. The guard trigger rejects it.
8. Insert the same `sync_events` row twice with the same id. The second insert conflicts on the primary key, which the app treats as already synced.

Record the results, with dates, in the testing documentation when that document exists. Any failure stops the pilot data load until fixed in a new migration.

## 7. Rules that never change

- No Supabase project is created, and no migration is applied, without the owner's explicit decision.
- The service role key never enters client code or this repository.
- Money is integer paisa, every business table carries `outlet_id`, and RLS stays enabled on every table.
- Corrections are new rows. History is never edited or deleted to make numbers look clean.
- The outlet's data belongs to the outlet. Export and backup expectations are in [Security](../docs/SECURITY.md) section 7.

## 8. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | First backend guide: schema as code in `migrations/0001_init.sql`, plain statement that no project exists yet, environment variables, apply-later sequence, seed guidance, isolation checks |

Author: [Abdul Hayy Khan](https://abdulhayykhan.dev)
