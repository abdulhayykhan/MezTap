# MezTap Architecture

| Field | Value |
| --- | --- |
| Document | Architecture |
| Version | 1.0 |
| Status | Phase 1 build, 22 December 2026. Backend schema as code, no Supabase project created yet |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [PRD](PRD.md), [Design](DESIGN.md), [Decisions](DECISIONS.md), [Security](SECURITY.md), [Supabase Backend](../supabase/README.md), [App](../app/README.md), [README](../README.md) |

## Contents

1. Purpose and principles
2. System overview
3. The app: screens and navigation
4. Local store and outbox
5. Sync adapter interface
6. Demo outlet mode
7. Menu extraction provider interface
8. Printing and receipts
9. Data flow, offline and online
10. Tenant isolation
11. Money rules
12. Deployment shape
13. Honest limits
14. Change log

## 1. Purpose and principles

This document describes how the MezTap Phase 1 app in `app/` is built: a mobile-first, offline-first point of sale for small cafes and fast food outlets in Pakistan. The [Blueprint](BLUEPRINT.md) is the source of product truth and the [PRD](PRD.md) holds the numbered requirements. This document covers the system that implements them, and states plainly where Phase 1 stops.

Principles, in order:

1. **Billing never stops.** Every order, payment, and kitchen ticket is written to the device first. The network is an enhancement, never a requirement at the counter.
2. **One codebase, every screen size.** Phone is the primary device. Tablet, desktop, and laptop run the same app expanded. No feature is desktop-only.
3. **The database enforces trust.** Tenant isolation, append-only money records, and role limits hold in Postgres Row Level Security and triggers, not only in UI code that a direct API call could bypass.
4. **Portable and free until charging.** A static PWA plus Supabase, hostable anywhere, on free tiers while there is no revenue (Decisions D-08 and D-17).
5. **Honest limits.** Where Phase 1 cannot guarantee something, the document and the product say so, instead of implying it works.

## 2. System overview

| Layer | Choice | Role |
| --- | --- | --- |
| App | React, TypeScript, Vite, Tailwind CSS, installable PWA | One codebase for waiter, counter, kitchen, and owner, on phone, tablet, and desktop |
| Local data | IndexedDB, with an outbox queue | Device-first storage of the outlet data and every unsynced change |
| Sync | Adapter interface with local-only mode and a Supabase adapter | The app never talks to a backend directly, only through the adapter |
| Backend | Supabase Postgres, Auth, Realtime, Row Level Security | Multi-tenant storage with isolation enforced in the database. Schema as code in `supabase/migrations/0001_init.sql`, not applied yet |
| Hosting | Vercel Hobby for prototype and free pilot | Static files only, portable to another static host without a rewrite |
| Menu extraction | Provider interface with human confirmation | Menu photo to draft items and prices. Nothing goes live until the owner confirms every row |

```text
  Waiter phone      Counter tablet      Kitchen phone      Owner phone
        \                 |                   /                  /
         \                |                  /                  /
          +---------------+-----------------+------------------+
                          |
                  MezTap PWA (app/)
            React + TypeScript + Vite + Tailwind
                          |
              IndexedDB local store + outbox
                          |
                  Sync adapter interface
                    /                \
          Local-only mode        Supabase adapter
          (no backend,           (Postgres + Auth +
           current default)       Realtime + RLS)
```

Every device runs the full app and holds a local copy of its outlet data. Roles decide what a signed-in staff member sees and can do on that device, by PIN. There is no separate waiter app, kitchen app, or owner app to keep in step.

## 3. The app: screens and navigation

Bottom navigation has exactly 4 tabs, per the Blueprint and [Design](DESIGN.md): **Orders, Tables, Menu, Hisaab**. The remaining screens are reached from inside those tabs and from role-appropriate entry points, so a waiter in a rush sees a short path, not a menu of features.

| Screen | Purpose | Primary user |
| --- | --- | --- |
| Setup | One-time wizard: outlet basics, menu photo or template, tables, staff PINs, payments, optional printer, guided test order | Owner |
| Orders | Counter POS and order list: dine-in, takeaway, delivery, phone or WhatsApp orders, hold and recall | Cashier, waiter |
| Tables | Visual table map, free, occupied, and bill requested states, running table orders across rounds | Waiter, cashier |
| Kitchen | Kitchen queue by station, large cards, Preparing and Ready in one tap, elapsed time, late orders in chili | Kitchen |
| Bill | Bill review, discount with limit and PIN override, tax by payment method, split and partial payment, print or WhatsApp receipt | Cashier |
| Menu | Categories, items, variants, and modifiers, prices editable by owner and manager only | Owner, manager |
| Hisaab | Owner view: today sales, cash expected in drawer, expenses, discounts and voids, day closing | Owner, manager |
| Settings | Outlet settings, staff and PINs, tax and service charge, payment methods, printer, sync status, data export | Owner |

Navigation shows only what the role may use. A waiter never sees price editing, reports, or day totals. The kitchen sees the kitchen queue. Hisaab is owner and manager territory. Role visibility in the UI is a usability rule; the same limits are enforced again in the database policies described in section 10 and in [Security](SECURITY.md).

Sync status is a simple green or yellow dot in the header. Green means synced, yellow means waiting. The owner also sees the unsynced bill count. No technical words for staff.

## 4. Local store and outbox

IndexedDB is the device's source of truth while working. The local store holds the same entities as the server schema: outlet, staff, categories, menu items, variants, modifiers, tables, orders, order lines, payments, expenses, audit entries, and day closes. A device can therefore run the full rush with no connection at all.

Rules:

- **Write local first, always.** Taking an order, sending it to the kitchen, taking payment, and closing the day all complete against IndexedDB. The UI never waits on the network.
- **Client-generated UUIDs.** Every record gets its UUID on the device at creation. Sync retries are idempotent: the same record arriving twice is recognised, not duplicated.
- **Outbox queue.** Every local change that must reach the server is appended to an outbox as a sync event with its own client UUID, the entity type and id, the operation, and the full record snapshot. Events leave the outbox only after the adapter confirms delivery.
- **Append-only money.** Orders and payments are never edited in place to fix a mistake. A void, refund, or correction is a new record linked to the original, locally and on the server, so the audit trail reads the same on every device.
- **Price snapshots.** An order line stores the item name, variant, modifiers, and unit price actually charged. Menu edits never rewrite an old bill.
- **Versioned menu.** Menu and price changes carry a version. A device with an older menu keeps selling at the prices it has and updates on sync.
- **Table state is derived.** Free, occupied, and bill requested come from open orders, never from a stored flag that devices could disagree about.
- **Setup progress persists.** The wizard saves at every step in the local store, so closing the app mid-setup resumes where it stopped.

## 5. Sync adapter interface

The app depends on one sync adapter interface, with two implementations. Screens and business logic do not know which one is active.

| Mode | When | Behaviour |
| --- | --- | --- |
| Local-only | Default today, and whenever Supabase environment variables are absent | Outbox events accumulate safely on the device and the sync dot shows waiting. All screens work. Data lives on that one device only |
| Supabase | When `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_OUTLET_ID` are configured and the user is signed in | Outbox events are pushed to `sync_events` and the entity tables, remote changes are pulled, and Realtime channels per outlet keep kitchen, counter, waiter, and owner screens current |

Adapter contract:

- Push is idempotent. Events carry client UUIDs and the server `sync_events` primary key makes a re-sent event a safe no-op.
- Pull is tenant-scoped. A device only ever requests its own outlet, and Row Level Security enforces that on the server regardless of what the client asks for.
- Conflicts are designed to be rare. Append-only orders and payments merge by union. Menu changes carry versions, and the newer version wins for future orders only. Table state is derived, so it cannot conflict.
- Failure is visible and retryable. A failed push keeps the event in the outbox, the dot stays yellow, and the next connection retries. Nothing is silently dropped.
- No secret ever crosses the adapter from the client. The anon key and a signed-in user session are the only credentials the app holds. The service role key never ships in the client.

No Supabase project has been created yet, and creating one is the owner's decision. The schema, environment variables, and apply-later sequence are in the [Supabase Backend guide](../supabase/README.md). Local-only mode is therefore not a placeholder: it is the mode the pilot preparation runs in today.

## 6. Demo outlet mode

Demo mode loads a seeded demo outlet into the local store: a sample menu, tables, staff, and orders, so the full flow from setup to kitchen to bill to Hisaab can be shown and timed without touching real data.

- Demo data is marked as demo and kept separate from any real outlet data on the device.
- Demo mode never syncs. Outbox events from a demo outlet are not pushed, even if a backend is configured.
- Leaving demo mode returns to the real local outlet, or to setup if none exists yet.
- Demo numbers are never presented as real sales, in the app or in documentation. Screenshots from demo mode are labelled as demo captures.

## 7. Menu extraction provider interface

Setup from a menu photo is the headline feature, and it sits behind a provider interface so the extraction engine can change without touching the wizard.

- Input: a menu card photo or PDF uploaded by the owner.
- Output: draft categories, items, and prices, each row with a confidence marker. Low-confidence rows are highlighted in the wizard.
- The owner confirms or edits every row. Nothing extracted goes live automatically, so an extraction error never silently becomes a wrong price at the counter.
- Fallback: menu templates (cafe, fast food, chai and snacks, pizza, BBQ) with tick-and-adjust prices, for outlets with no menu card. Manual entry always works.
- A vision model provider needs an API key, and a key must never ship in the static client bundle where anyone can extract it. A real provider therefore runs behind a trusted server endpoint, which Phase 1 does not have yet. Until that exists, extraction is exercised through the interface with demo and manual paths, and the product does not claim live AI extraction it cannot securely run. See [Security](SECURITY.md) section 5.

## 8. Printing and receipts

Printing is optional and never blocks billing. The bill is saved first, then printing is attempted, and a failure can be retried.

| Path | Use |
| --- | --- |
| Kitchen screen | Default KOT path. Orders appear as large cards by station, no printer needed |
| Browser print view | Receipt and KOT layouts for 58mm and 80mm thermal paper, printed through the device operating system print flow to a connected printer |
| Bluetooth thermal printer | Phone and tablet counter path where the browser and printer support it. Support varies by browser and device, so the screen and WhatsApp paths always remain available |
| USB and LAN printer | Desktop and counter tablet path through the operating system print flow |
| WhatsApp receipt | Bill text sent to the customer's WhatsApp, or no receipt at all, at the customer's choice |
| Reprint and void slip | Reprint with the bill number shown as a reprint, void and cancel slips with the reason, mirrored in the audit list |

Receipt content: outlet name, bill number, items with quantities and prices, discount, service charge, tax line, total, payment method, and a thank-you line. Tax authority invoice number and QR code join in Phase 3, after certification requirements are confirmed with the authority.

What a receipt exposes is a security question as well as a printing one. See [Security](SECURITY.md) section 8.

## 9. Data flow, offline and online

### 9.1 Online, the normal rush

1. Waiter opens a table on the Tables tab, taps items, taps Send to Kitchen. The order and lines are written to IndexedDB and an outbox event is queued.
2. The sync adapter pushes the event. Other devices of the outlet receive it, the kitchen screen shows the card, and the counter sees the table occupied.
3. Kitchen taps Preparing, then Ready. Counter and waiter see the status change.
4. Cashier opens Bill, selects the payment method, and tax recalculates from outlet configuration. Payment is recorded, the bill prints or goes to WhatsApp, and the table frees.
5. Hisaab updates live: sales, cash expected, discounts, and voids with staff names.

Target timings from the Blueprint: one dine-in order under 30 seconds, order to kitchen screen or KOT under 5 seconds when a connection path is available, day closing under 2 minutes.

### 9.2 Offline, load-shedding or a dead connection

1. Every step above still works on the device in hand. Orders, kitchen status on that device, payments, and day closing all write to IndexedDB.
2. Outbox events accumulate in order. The sync dot turns yellow and the owner sees the unsynced count.
3. When any connection returns, the adapter pushes the outbox, idempotent UUIDs prevent duplicates, remote changes pull down, and the dot turns green.

Honest Phase 1 limit, stated in the Blueprint and PRD FR-51: each device keeps billing offline and everything merges on reconnect. Guaranteed order delivery from a waiter phone to a separate kitchen phone during a full internet cut would need a local relay on the outlet Wi-Fi, which is a Phase 2 evaluation. Phase 1 does not promise it. A single-device counter, or a kitchen screen on the counter device, is unaffected.

### 9.3 Day closing

Expected cash is computed from cash payments, refunds, corrections, and cash expenses for the business date. The owner counts the drawer, enters the counted amount, and the difference is shown plainly, with the discount and void audit list beside it. Closing writes an append-only day close record with the owner or manager PIN. A closed day is corrected with a new linked record, never edited.

## 10. Tenant isolation

One deployment serves many outlets in the data model, and isolation is enforced at three layers:

1. **Schema.** Every business table carries `outlet_id`. Composite foreign keys of the form `(outlet_id, parent_id)` make cross-outlet references impossible, even from buggy or hostile client code.
2. **Row Level Security.** Every table has RLS enabled. Policies check `outlet_members` through security definer helper functions, so a signed-in user can only access rows of outlets they belong to. Payments, expenses, audit entries, and day closes are narrower still: owner, manager, and cashier for payments, owner and manager for the rest. No policy exists for the anon role, so the public anon key alone reads nothing.
3. **Client.** The app holds one active outlet, stamps every local record and outbox event with its `outlet_id`, and only requests that outlet. This layer is convenience and correctness, never the security boundary.

Append-only rules are also database rules. Payments, audit entries, and day closes have no update or delete policy and are blocked by trigger. Paid or voided orders freeze their money fields. There is no delete path for business records through the API, only deactivation and correction rows.

## 11. Money rules

- Money is integer paisa everywhere: local store, sync payloads, database columns, and calculations. Rs 1 is 100 paisa. Floating point never touches money.
- The UI shows the Rs prefix with tabular numbers and no rupee decimals, for example Rs 1,250.
- Rates are integer basis points. Tax 8 percent is 800, service charge and discount percent follow the same rule, so rate maths is integer maths with one defined rounding step at the bill line.
- Tax is per-outlet configuration by payment method, never hard-coded. As checked in December 2026, Sindh charges 8 percent on digital payments and 15 percent on cash, and Punjab 8 percent on digital and 16 percent on cash. Rates are re-verified with SRB and PRA sources at launch. Tax-exempt outlets set tax to zero, and MezTap never forces a tax the outlet does not charge.
- Service charge is separate from tax and can be switched off.
- Every bill stores subtotal, discount, service charge, tax, total, and the rates applied, and the database checks that total equals subtotal minus discount plus service charge plus tax.
- Split and partial payments are several payment rows against one order. Udhaar is a payment row naming the customer. Refunds and corrections are negative rows with a reason, linked to the original.
- MezTap records payments. It does not hold customer money in Phase 1.

## 12. Deployment shape

- The app builds to static files and installs as a PWA from a link or QR code. No Play Store wait for the pilot, and the app opens from cache after install.
- Hosting is Vercel Hobby for the prototype and free pilot, per Decisions D-17. The frontend uses no host-specific features, so moving to Vercel Pro, Cloudflare Pages, or any static host is a configuration change, not a rewrite.
- Before charging customers, the host decision is re-evaluated with current plan terms, because Vercel Hobby terms are personal and non-commercial only. Paid infrastructure is budgeted from subscription revenue, and no outlet is charged until the service is dependable.
- Backend configuration is three environment variables, listed in the [Supabase Backend guide](../supabase/README.md). With none set, the deployed app runs local-only, which is a supported mode.
- Updates ship as new static builds. The service worker cache is versioned so devices pick up the new build without losing local data, and IndexedDB data survives app updates.

## 13. Honest limits

- **No backend yet.** No Supabase project exists. Cross-device sync, remote owner visibility, and server backup begin only when the owner decides to create the project and apply the schema.
- **Local-only mode is single-device.** Data lives in one browser profile on one device. Losing the device, clearing browser storage, or browser storage eviction under pressure can lose unsynced and even synced-local data. Export exists for this reason, see [Security](SECURITY.md).
- **Offline kitchen delivery is not guaranteed across devices** during a full internet cut. See section 9.2. The local relay is a Phase 2 evaluation.
- **Free tiers can pause.** Vercel Hobby and Supabase free quotas suit a pilot with a handful of outlets. They are not dependable commercial infrastructure, and charging waits for paid infrastructure.
- **Browser printing varies.** Bluetooth thermal support depends on browser and device. The kitchen screen, operating system print flow, and WhatsApp receipt are the fallbacks, and print failure never blocks a saved bill.
- **Live AI menu extraction needs a server endpoint** for its API key. The provider interface and confirmation flow are built, a production provider is not claimed until it can run without exposing a key.
- **PINs are a convenience gate, not strong authentication.** A 4 digit PIN on a shared device is rate limited and hashed, and it stamps actions with who did them, but it is not a substitute for the owner account or for device security. See [Security](SECURITY.md).

## 14. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | First architecture document: PWA app with 4-tab navigation and 8 screens, IndexedDB local store with outbox, sync adapter with local-only and Supabase modes, demo outlet mode, extraction provider interface, printing paths, offline and online data flow, tenant isolation, money rules, free deployment shape, honest limits |

Author: [Abdul Hayy Khan](https://abdulhayykhan.dev)
