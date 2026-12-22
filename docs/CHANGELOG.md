# MezTap Changelog

| Field | Value |
| --- | --- |
| Document | Changelog |
| Version | 1.3 |
| Status | Living document, started 22 December 2026 |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [Features](FEATURES.md), [Decisions](DECISIONS.md), [README](../README.md) |

## Contents

1. How this changelog works
2. 22 December 2026, Phase 1 build
3. 22 December 2026, SonarCloud quality gate fix
4. 22 December 2026, Roman Urdu default with English toggle
5. 23 December 2026, end-to-end testing fix round
6. 23 December 2026, live retest fix round
7. 23 December 2026, SonarCloud reliability fix
8. Change log

## 1. How this changelog works

Every release is dated and written in plain language. Planned features are labelled planned. A feature is not listed as released until it is built and verified in the running app. Pilot results are recorded only after a real pilot, never from demo data.

## 2. 22 December 2026, Phase 1 build

Status: Phase 1 product built in `app/`. Not yet pilot tested. No outlet is charged on this build until pilot gates pass and service is dependable.

Added:

- Setup wizard with menu photo extraction interface, manual entry, and bulk entry. Owner confirms every menu row before anything goes live. Without a configured extraction endpoint, setup uses manual and bulk entry and never fakes extraction.
- Counter POS for dine-in, takeaway, delivery, and phone or WhatsApp orders, with variants, modifiers, deals, hold and recall, discounts with manager PIN above the cashier limit, and void with reason.
- Tables with free, occupied, bill requested, and reserved states, elapsed time, move, merge, and split bill by item, by person, or by amount.
- Kitchen screen by station with preparing and ready, late order highlight, and KOT print at 58mm and 80mm.
- Waiter flow: table list, add items, send to kitchen, request bill. No price editing, reports, or day totals for waiters.
- Billing with service charge and tax by city and payment method. Cash with change, card, JazzCash, Easypaisa, split payment, partial payment, and udhaar for a named regular customer.
- Receipt print, WhatsApp receipt share, Web Bluetooth ESC/POS printing with browser print fallback. Print failure never blocks billing.
- Owner dashboard and Hisaab: live today sales, expected cash, wallet and card totals, udhaar, top items, busy hours, order type split, discounts and voids audit, expenses, and day closing with PIN.
- Menu management with categories, variants, modifiers, deals, availability, and versioned prices. Bills store the price actually charged.
- Staff and settings with role PINs, discount limit, tax and service charge settings, payment toggles, and data export as JSON and CSV.
- Offline-first IndexedDB storage with outbox. Sync adapter is local-only now and Supabase-ready.
- Clearly labelled demo outlet mode with seed menu for testing, training, and pitch videos. Demo data is never real sales.
- Installable PWA. Bottom navigation Orders, Tables, Menu, Hisaab. Desktop side bill panel and keyboard shortcuts.
- Documentation: [Features](FEATURES.md), [User Guide](USER-GUIDE.md), [Marketing](MARKETING.md), [Architecture](ARCHITECTURE.md), [Security](SECURITY.md), and this changelog. Decisions D-18 to D-20 recorded in [Decisions](DECISIONS.md).

Changed:

- Direction changed on 22 December 2026 from validation-first sequencing to building the final Phase 1 product now, with validation running alongside on the real app. See Decisions D-18 and D-20.
- The clickable prototype in `prototype/` is now design reference only. No deployment or testing effort goes to it. Waiter timing, owner demo, menu extraction test, and pilot run on the real app in `app/`, using demo outlet mode where suitable.
- Pitch and marketing run through product videos made from real screen recordings after the app build is verified. See [Marketing](MARKETING.md) and Decisions D-19.

Known limits, stated plainly:

- Not yet pilot tested in a real rush. Setup under 10 minutes, order under 30 seconds, order to kitchen under 5 seconds, day closing under 2 minutes, and training under 15 minutes are targets to prove in validation and pilot, not measured results yet.
- Sync is local-only now and Supabase-ready. Multi-device live sync needs the Supabase backend configured and verified.
- Menu photo extraction needs a configured extraction endpoint. Without it, manual and bulk entry carry setup.
- Phase 1 offline guarantee: each device keeps billing offline and merges on reconnect. Guaranteed kitchen delivery during a full internet cut through a local relay is a Phase 2 evaluation.
- Free tier infrastructure can pause under quota. Paid infrastructure is budgeted from subscription revenue before public launch and before charging.

## 3. 22 December 2026, SonarCloud quality gate fix

The first SonarCloud analysis of the repo reported 112 issues and a failing quality gate on reliability and security. The two bugs and the one vulnerability were in the real app and are fixed in code: unhandled promises in the service worker and the store provider are now awaited and caught, and ID generation no longer uses `Math.random`, it uses `crypto.randomUUID` with a `crypto.getRandomValues` fallback. The remaining app code smells, including readonly props, nested ternaries, and cognitive complexity in the main screens, were fixed by refactoring without changing behaviour.

Analysis scope is now declared in `sonar-project.properties` at the repo root. Sources are `app/src` and `app/public`, tests are `app/src/tests`. The `prototype/` folder is excluded because it is design reference only per Decisions D-20, it is not deployed, tested, or shipped, so its demo code should not decide the product quality gate. The `supabase/` folder is excluded because it holds a database migration that is reviewed as database code, not PL/SQL application code. This scoping does not hide any app issue, every issue in the shipped app was fixed in code.

## 4. 22 December 2026, Roman Urdu default with English toggle

App text is now Roman Urdu by default, with an English toggle in Settings and on the sign-in and setup screens. The choice is stored on the device, so each phone can differ. Cafe-standard words stay English in both languages: Order, Table, Kitchen, Bill, Menu, Cash, Card, Discount, and Hisaab stays Hisaab. Printed receipts and KOTs are unchanged. Documentation stays English. Recorded as Decisions D-21, closing OD-03.

## 5. 23 December 2026, end-to-end testing fix round

## 6. 23 December 2026, live retest fix round

## 7. 23 December 2026, SonarCloud reliability fix

Fixed three SonarCloud bugs from the post-testing analysis. The sheet dialog now handles the Escape key on the dialog element itself, in addition to backdrop click closing. Kitchen card ordering and outbox stable JSON key ordering now sort with an explicit string comparison, preserving the existing order. Tests, typecheck, and build pass.

## 8. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | Changelog started with the Phase 1 build entry |
| 1.1 | 23 December 2026 | End-to-end testing fix round entry added |
| 1.2 | 23 December 2026 | Live retest fix round entry added |
| 1.3 | 23 December 2026 | SonarCloud reliability fix entry added |
