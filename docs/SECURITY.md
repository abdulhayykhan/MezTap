# MezTap Security

| Field | Value |
| --- | --- |
| Document | Security |
| Version | 1.0 |
| Status | Phase 1 build, 22 December 2026. Backend schema as code, no Supabase project created yet |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [PRD](PRD.md), [Architecture](ARCHITECTURE.md), [Decisions](DECISIONS.md), [Supabase Backend](../supabase/README.md), [README](../README.md) |

## Contents

1. Purpose and threat model
2. Staff PINs: hashing and rate limiting
3. Roles and permissions
4. Tenant isolation with Row Level Security
5. Secrets handling
6. Audit trail
7. Data export, ownership, and backup
8. Print and WhatsApp data exposure
9. Honest limits of local-only mode
10. Before charging: lawyer review and launch checks
11. Change log

## 1. Purpose and threat model

MezTap holds an outlet's real sales data: every bill, discount, void, expense, and day closing. Owners hand that over on trust, and the product exists partly because cash leakage and deleted bills are the daily problem. Security in MezTap is therefore mostly about three things: proving who did what, keeping one outlet's data away from everyone else, and never losing or silently changing the money record.

Threats Phase 1 is designed against, in plain terms:

| Threat | Example | Main defence |
| --- | --- | --- |
| Staff hiding leakage | Discount pocketed, bill voided after cash taken, day total edited | Role limits, PIN override above discount limit, append-only payments and audit, frozen paid bills |
| Another outlet or outsider reading data | A login for one cafe querying another cafe's sales | Row Level Security on every table, composite tenant foreign keys, no anon access |
| A leaked key | Anon key copied from the app bundle, service role key committed to the repo | Anon key grants nothing without a member session. Service role key never ships in client or repo |
| A shared device at the counter | Waiter picking up the cashier tablet, guessing a PIN | Per-staff PINs, salted slow hashing, rate limiting with lockout, role-scoped screens |
| Data loss | Phone lost, browser storage cleared, free tier paused | Device-first storage with outbox, owner export, backup expectations stated honestly |
| Receipt data leaking | Bill with customer phone sent to the wrong WhatsApp number, printed bills in the bin | Minimum data on receipts, deliberate send action, exposure stated in section 8 |

Out of scope for Phase 1, stated plainly: MezTap does not hold customer money, does not process card payments, and does not store card numbers. Card, JazzCash, and Easypaisa payments happen on the outlet's own terminal or wallet, and MezTap records the method and amount. That keeps payment compliance light and removes a whole class of risk.

## 2. Staff PINs: hashing and rate limiting

Staff sign in on a shared device with a 4 digit PIN. No email or password for staff. The owner account uses proper authentication. Role switching by PIN takes under 3 seconds, and every action is stamped with the staff member who did it.

Hashing rules:

- The plain PIN is never stored, logged, synced, or shown. Only a salted slow hash is kept, in the local store and in the `staff.pin_hash` column.
- The hash uses a recognised slow password hashing function, Argon2id, bcrypt, scrypt, or PBKDF2 where the platform limits the choice, with a unique random salt per staff member stored inside the hash string and a work factor tuned so one verification is fast for a person and expensive at guessing scale.
- Verification compares hashes in constant time where the platform provides it. The PIN pad never reveals whether a staff name or a PIN was the wrong part.
- Changing a PIN requires the current PIN or an owner or manager PIN, and writes an audit entry. A staff member who leaves is deactivated, which kills their PIN everywhere on sync, rather than deleted, so their history stays readable.

Rate limiting rules:

- Failed attempts are counted per staff record, with the last attempt time kept. The schema carries `failed_pin_attempts`, `pin_locked_until`, and `last_pin_attempt_at` for this.
- After a small number of consecutive failures, further attempts lock for a growing delay. The lock is visible as a plain wait message, never as a technical error, and a correct PIN during lockout still waits, so the lock cannot be probed.
- A successful entry resets the failure count.
- Discount override, void, refund, price change, and day closing ask for the required PIN at the moment of the action, not only at sign-in. A device left signed in as cashier cannot void a bill on a waiter's say-so without the manager PIN.

Honest limit: a 4 digit PIN has only 10000 possibilities. Hashing and rate limiting make guessing slow and visible, and the PIN's real job is attribution, stamping who did what, plus keeping honest staff out of screens that are not theirs. It is not strong authentication. Device lock screens, the owner account password, and physical control of counter devices still matter, and the product copy must never claim a PIN makes the outlet hack-proof.

One further exposure, recorded deliberately: member devices hold staff PIN hashes so PIN switching works offline. That is why the hash must be slow and salted, and why sync payloads carrying staff records are treated as sensitive. A leaked hash still faces the full guessing cost, and PINs can be rotated for the whole outlet if a device is lost.

## 3. Roles and permissions

| Role | Can do | Cannot do |
| --- | --- | --- |
| Owner | Everything: live sales, reports, staff, prices, tax settings, day closing, export | Nothing restricted inside the outlet |
| Manager | Owner powers except price and staff changes, if enabled | Change prices or staff, unless the owner enables it |
| Cashier | Orders, billing, payments, discounts within limit | Discount above limit without manager PIN, price changes, reports beyond the day |
| Waiter | Table orders, add items, request bill | Price editing, reports, day totals, payments data |
| Kitchen | See kitchen queue, mark preparing and ready | Billing, prices, reports, payments data |

Enforcement is layered, and the UI layer is the weakest by design:

1. **Screens.** Navigation and actions show only what the role may use. This prevents accidents and keeps training under 15 minutes.
2. **App rules.** Discount limits, PIN overrides, void reasons, and day-close PIN checks run in business logic before anything is written.
3. **Database policies.** Row Level Security narrows by role as well as by outlet: payments are owner, manager, and cashier only; expenses, audit entries, and day closes are owner and manager only; menu, price, table, and staff writes are owner and manager only. A waiter device calling the API directly still cannot read takings or change a price.
4. **Triggers.** Paid or voided orders freeze their money fields. While an order is open, only owner, manager, and cashier members can change its money fields through the API. Payments, audit entries, and day closes cannot be updated or deleted at all.

Two membership concepts must not be confused. An `outlet_members` row says which signed-in account may access an outlet and with what role. A `staff` row is a PIN identity inside the outlet. A shared counter tablet may be signed in once and switch staff by PIN all day. The audit trail records both the staff identity and, where available, the signed-in user and device.

## 4. Tenant isolation with Row Level Security

Every business table carries `outlet_id`, and Row Level Security is enabled on every table in `supabase/migrations/0001_init.sql`.

- Policies check membership through security definer helper functions, `is_outlet_member` and `has_outlet_role`, with a pinned empty search path. A member can only access rows of outlets they belong to.
- No policy is granted to the anon role. A request with only the public anon key and no signed-in member session reads and writes nothing.
- Composite foreign keys of the form `(outlet_id, parent_id)` stop a row in one outlet referencing a parent in another, for example an order line pointing at another outlet's menu item. Application bugs cannot cross the tenant boundary.
- `outlet_id` cannot change after insert, enforced by trigger, so a row can never be moved into another outlet.
- There is no delete policy for business records. Menu items, tables, and staff are deactivated. Money records are corrected with new linked rows. The only API delete is outlet membership removal by the owner.
- The bootstrap path is narrow: a signed-in user creates an outlet as its creator, then inserts their own owner membership. Nobody can add themselves to an existing outlet they do not already own.

The isolation checks to run after applying the schema, with two test outlets, are listed in the [Supabase Backend guide](../supabase/README.md) section 6. They are a gate: real outlet data does not go in until every check passes.

## 5. Secrets handling

| Secret or key | Where it may live | Where it must never live |
| --- | --- | --- |
| `VITE_SUPABASE_ANON_KEY` | App environment, browser bundle | Nowhere is forbidden, it is public by design, but it is still not pasted into documents or screenshots as a habit |
| `VITE_SUPABASE_URL`, `VITE_OUTLET_ID` | App environment, browser bundle | Same habit rule as above |
| Supabase service role key | Trusted server environment only. Phase 1 has none, so it stays in the dashboard | Client code, `.env.example`, the repository, chat, screenshots. It bypasses Row Level Security completely |
| Database password, connection string, JWT secret | Dashboard and password manager | Repository, client, documents |
| Menu extraction provider API key | Trusted server endpoint only, when one exists | The static client bundle, where anyone can extract it |
| Staff PINs | The staff member's memory | Storage in plain text, logs, sync payloads, support messages |
| Owner account password | Password manager | Repository, shared notes, the outlet counter |

Repository rules:

- The repository carries `.env.example` with empty placeholders and variable names only. Real values go in a local `.env` file that is git-ignored and never committed.
- If a secret is ever committed, it is treated as leaked: rotate it first, then clean history. Deleting the line in a later commit is not a fix.
- Logs and error reports never include PINs, PIN hashes, payment references, customer phone numbers, or full sync payloads.
- Support never asks an owner or staff member for a PIN, password, or service role key, and product copy says so, so a request like that is recognisable as fraud.

## 6. Audit trail

The audit trail is how an owner proves where a cash difference went. It is a product feature, not a debug log.

What writes an audit entry: discount above the cashier limit and the PIN that approved it, bill void and reprint, refund and payment correction, price and menu changes, staff and PIN changes, day closing and day-close corrections, tax and service charge setting changes, and data export.

Each entry records the outlet, the staff member, the signed-in user and device where available, the action, the entity it touched, the amount in paisa where money moved, the reason given, and the time. Entries are append-only: no update or delete policy, and a trigger blocks both. Only owner and manager can read the trail.

Corrections follow the same rule everywhere. A wrong payment is fixed by a new correction row linked to the original. A closed day is fixed by a new day close linked to the original. A voided bill stays on record with its reason. History is never edited to make numbers look clean, because the moment history can be edited, the audit trail stops proving anything.

## 7. Data export, ownership, and backup

The outlet's data belongs to the outlet.

- **Export.** The owner can export the outlet data, menu, orders, payments, expenses, audit entries, and day closes, in an open format they can keep and open without MezTap. Export requires the owner role and writes an audit entry. An export file contains full sales and customer phone data, so the app warns the owner to store it like cash records, not to forward it casually.
- **Ownership.** Cancelling MezTap never takes the data with it. Export stays available, and the terms document will state retention and deletion plainly once reviewed, see section 10.
- **Backup, server mode.** When a Supabase project exists, database backup depends on the plan. Free tier backup is limited and a paused project is not a backup. Before charging, the plan must include backups the owner can rely on, and a restore must be tested, not assumed. An untested backup is a hope.
- **Backup, local-only mode.** There is no server copy. The export is the backup, and section 9 states the risk plainly.
- **Deletion.** Deleting an outlet's data is an administrator action after export, never a button a staff PIN can reach. Legal retention duties, for example tax records, are confirmed in the lawyer review before charging.

## 8. Print and WhatsApp data exposure

Receipts and kitchen tickets carry data out of the system, onto paper and into chat apps. That is their job, and the exposure is managed by keeping the data minimum and the action deliberate.

- A customer receipt shows outlet name, bill number, items, amounts, tax line, total, and payment method. It does not show staff PINs, day totals, other customers, or internal notes. A payment reference is shown only where the customer needs it for their own record.
- A kitchen ticket shows table, items, modifiers, and note. It does not show prices, payment method, or customer phone. Kitchen paper in the bin tells nobody what the outlet earned.
- A WhatsApp receipt goes only to the number the cashier confirms on screen, as a deliberate tap, never automatically to a number typed earlier in the day. Once sent, the message lives in WhatsApp and on the customer's phone, outside MezTap control. Customer phone numbers are collected only where the order needs them, delivery and udhaar, and are never printed on kitchen tickets.
- Reprints are marked as reprints, so a second copy of a bill cannot quietly pass as a second sale or a refund claim.
- Printer pairing is a physical security matter: a Bluetooth printer paired to a stranger's phone in the food court prints your bills for them. Pairing happens in Settings under the owner role, and the guide tells owners to check paired devices when a printer behaves strangely.

## 9. Honest limits of local-only mode

Local-only mode is the current mode: no Supabase project exists yet, and the app runs fully on one device. Its limits are stated here so nobody sells or relies on protection it does not have.

- **One device holds everything.** Data lives in that browser profile's IndexedDB. A lost, broken, or reset phone, cleared browser storage, or storage eviction on a full device can destroy the only copy. Export regularly is the mitigation, and it is manual.
- **No remote visibility or revocation.** The owner cannot see sales from home, and cannot cut off a device that left with a staff member. Changing PINs on the remaining devices does not reach the missing one.
- **PINs gate screens, not the data itself.** Someone with the unlocked device and browser access can reach the stored data outside the app. Local-only mode has no server checking membership, because there is no server.
- **No cross-device truth.** Two devices in local-only mode hold two separate outlets in effect. Their records do not merge later by magic. One device is the counter of record until sync exists.
- **Clock and date trust.** Business dates come from the device clock. A wrong device date puts bills in the wrong day, and day closing shows it rather than hiding it.

None of this makes local-only mode useless. It runs a single counter through load-shedding, it demos the product, and it pilots the flow. It is simply not the same promise as synced, backed-up, multi-device operation, and pricing and sales copy must keep that line clear.

## 10. Before charging: lawyer review and launch checks

MezTap does not charge any outlet until the service is dependable and the paperwork is reviewed. Specifically, before the first paying outlet:

1. **Lawyer review** of the privacy policy and subscription terms, covering what data is collected, why, retention, owner rights, data ownership and export, deletion, support hours, and liability. Drafts are drafts until reviewed. Repository visibility and trademark filing are decided with the same advice, per Decisions OD-02 and OD-07.
2. **Tax verification.** Provincial restaurant tax rates and any e-invoicing duties are re-verified with SRB, PRA, and FBR sources at launch, and kept configurable per outlet. MezTap records tax, it does not give tax advice.
3. **Paid infrastructure.** Hosting and database move off free personal tiers to plans whose terms allow commercial use and whose backup and uptime match the promise, funded from subscription revenue, per Decisions D-17.
4. **Isolation and restore tests pass** on the production project: the checks in the [Supabase Backend guide](../supabase/README.md) section 6, plus a tested backup restore.
5. **Secrets sweep.** Repository, build output, and documents checked for keys, passwords, PINs, and real customer data before any public claim.

## 11. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | First security document: threat model, PIN hashing and rate limiting, roles and permissions, RLS tenant isolation, secrets handling with anon key only in client, audit trail, export and ownership, backup, print and WhatsApp exposure, local-only limits, lawyer review before charging |

Author: [Abdul Hayy Khan](https://abdulhayykhan.dev)
