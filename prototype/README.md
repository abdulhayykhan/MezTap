# MezTap Clickable Prototype

| Field | Value |
| --- | --- |
| Document | Prototype guide |
| Version | 1.0 |
| Status | Built for Phase 0 validation, 22 December 2026. Not validated with real waiters or owners yet |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](../docs/BLUEPRINT.md), [Brand Guide](../docs/BRAND.md), [PRD](../docs/PRD.md), [Design](../docs/DESIGN.md), [Validation](../docs/VALIDATION.md), [Decisions](../docs/DECISIONS.md), [Roadmap](../docs/ROADMAP.md), [README](../README.md) |

## What this is

A single self-contained clickable prototype at [index.html](index.html), built to test the MezTap order flow with real waiters and to show cafe owners the setup and counter story during Phase 0 validation.

It is clearly labelled **Prototype, demo data** in the header. It is not the real app. There is no backend, no account, no saving, and no personal data. All state lives in page memory and resets on refresh.

Demo data is a small Karachi cafe menu: 4 categories, 20 items, realistic Rs prices, and 3 deals. Tables, kitchen cards, bill figures, and Hisaab totals are seeded demo values.

## How to open it

- Open `prototype/index.html` in any modern phone or desktop browser. No build step and no server are needed.
- An internet connection only loads the Google Fonts typefaces, Plus Jakarta Sans and Inter. Without internet the prototype still works in fallback fonts.
- On a phone, use it one-handed in portrait. That is the validation surface.
- On desktop or laptop, the same page expands: wider item grid, table grid, and a side bill panel for the current order. It is not a stretched phone layout.

## Deployment

Deployment stays free for now, per [Decisions](../docs/DECISIONS.md) D-17. The prototype and the free pilot run on Vercel Hobby. The frontend stays a portable static PWA with a Supabase backend, so the host can change without a rewrite. Before charging customers, Vercel Pro versus Cloudflare Pages is re-evaluated, because Vercel Hobby terms are personal and non-commercial only.

This prototype folder is static, so it can be hosted as-is on that free tier. No deployment is done from this document.

## Screens

| Screen | How to reach it | What it shows |
| --- | --- | --- |
| Orders | Bottom navigation, Orders | Table or takeaway target, search, category chips, large item tiles, Options sheet for modifiers, quantity steppers, sticky total bar, one large Send to Kitchen action, sent confirmation |
| Tables | Bottom navigation, Tables | 12 tables in free, occupied, and bill requested states, running total and minutes, tap to start an order, add a round, request bill, or open the bill |
| Kitchen | Header, Kitchen | Order cards by station, Kitchen and Chai counter, elapsed timer, late state in Chili after 15 minutes, Preparing, Ready, and Served actions |
| Bill | Table detail, Open bill, or desktop panel | Items, 5 percent service charge, tax line that changes with payment method, Cash, Card, JazzCash, and Easypaisa choices, simple equal split, pay and done state |
| Menu | Bottom navigation, Menu | Demo menu by category with on and off availability, plus the setup demo entry |
| Setup demo | Header, Setup, or Menu card | Menu photo step mock, demo extracted items table with confirm rows and one highlighted check-price row, finish state. Extracted data is labelled demo |
| Hisaab | Bottom navigation, Hisaab | Today sales, order count, expected cash, money by method, discounts and voids summary, udhaar, day closing confirm and closed state |

Bottom navigation is Orders, Tables, Menu, Hisaab, per the [Design](../docs/DESIGN.md) system. Kitchen and Setup are header actions in this prototype so the four-tab staff navigation stays exact.

## Validation tasks mapped to screens

The waiter timing test in [Validation](../docs/VALIDATION.md) section 5 uses three scripted tasks. In this prototype they map as follows. Table T5 starts free so Task A is a clean first round.

| Task | Script in this prototype | Screens used | Done when |
| --- | --- | --- | --- |
| A. Open table and first round | Open Tables, tap T5, Start order. Add Zinger Burger with Options, Extra cheese. Add Masala Fries. Add Cold Drink 345 ml. Tap Send to Kitchen | Tables, Orders, Options sheet, confirmation | The green Order sent to kitchen confirmation is visible |
| B. Round 2 on the same table | Open Tables, tap T5, Add round. Add Doodh Patti Chai. Add Kulfa Falooda. Tap Send to Kitchen | Tables, Orders, confirmation | The second sent confirmation is visible, and T5 shows the combined running total |
| C. Request bill | Open Tables, tap T5, Request bill. Then Open bill to show the counter side | Tables, Bill | T5 shows the amber Bill requested state, and the bill opens with items, service charge, tax, payment choices, and split |

Timing follows the Validation plan: observer stopwatch, one short demonstration first, run 1 is learning, runs 2 and 3 are timed, median Task A under 30 seconds is the gate. This prototype being built does not mean the gate has passed. No waiter has run it yet.

For owner demos, the setup teaser is the story screen: menu photo, confirm extracted rows, test order. Say plainly that extraction in the prototype is demo data. The real extraction accuracy gate is the 10 menu-card test in the Validation plan, section 4.

## What is demo only

- Menu, prices, tables, kitchen cards, Hisaab figures, and extracted setup rows are seeded demo data.
- Tax uses Karachi demo rates from the PRD: Sindh cash 15 percent, digital 8 percent, checked December 2026. Real rates are configurable per outlet and re-verified at launch.
- Sync dot is always green. Offline queue, sync, PIN roles, printing, WhatsApp receipt, discounts with manager PIN, voids with reason, table move and merge, and data export are Phase 1 product behaviour, not in this prototype.
- Payment buttons record a demo payment in page memory only. No money moves.
- Refreshing the page resets everything. That is intentional for repeatable validation runs.

## Known limits

- No backend, no persistence, no multi-device sync. Waiter, kitchen, and counter are views in one page, not separate phones.
- Item tiles use initial letters instead of food photos. Real tile photos come with the real menu in the build.
- Search is typed only. Voice search is a Phase 1 item and is not faked here.
- Modifier entry is the Options button on suitable items. The real app also supports long press, per the Design system.
- Kitchen timers use seeded start times and update every 20 seconds.
- Accessibility basics are in place, labels, focus ring, large targets, but a full accessibility audit belongs to the Phase 1 build.

## Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | First clickable prototype: Orders, Tables, Kitchen, Bill, Menu, Setup demo, and Hisaab in one static file, with validation task mapping and free Vercel Hobby deployment note |
