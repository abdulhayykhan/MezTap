# MezTap Feature Register

| Field | Value |
| --- | --- |
| Document | Feature Register |
| Version | 1.0 |
| Status | Phase 1 built 22 December 2026, not yet pilot tested |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [PRD](PRD.md), [User Guide](USER-GUIDE.md), [Architecture](ARCHITECTURE.md), [Security](SECURITY.md), [Marketing](MARKETING.md), [Changelog](CHANGELOG.md), [README](../README.md) |

## Contents

1. How to read this register
2. Feature register summary
3. Setup wizard
4. Counter POS
5. Tables
6. Kitchen and KOT
7. Waiter flow
8. Billing and payments
9. Owner dashboard
10. Day closing and Hisaab
11. Menu management
12. Staff and settings
13. Offline and sync
14. Printing
15. Demo outlet mode
16. Change log

## 1. How to read this register

Each Phase 1 feature area follows the per-feature template in the [Blueprint](BLUEPRINT.md), section 19.2: purpose, who uses it, flow, rules, offline behaviour, errors, acceptance criteria, and status and history. Screenshots are real captures from the running app and are added after the build is verified on phone and desktop. Rendered mockups, if ever used, are labelled as mockups.

Status is honest: built, not yet pilot tested. Timing targets are the fixed numbers in the Blueprint, section 3: setup under 10 minutes, dine-in order under 30 seconds, order to kitchen under 5 seconds, day closing under 2 minutes, new staff training under 15 minutes. They are acceptance targets, not measured pilot results yet.

The app is in `app/`: React, TypeScript, Vite, Tailwind, installable PWA. Bottom navigation is Orders, Tables, Menu, Hisaab. Desktop adds a side bill panel and keyboard shortcuts. The prototype in `prototype/` is design reference only.

## 2. Feature register summary

| Feature area | Phase | Status | Pilot tested |
| --- | --- | --- | --- |
| Setup wizard | 1 | Built | No |
| Counter POS | 1 | Built | No |
| Tables | 1 | Built | No |
| Kitchen and KOT | 1 | Built | No |
| Waiter flow | 1 | Built | No |
| Billing and payments | 1 | Built | No |
| Owner dashboard | 1 | Built | No |
| Day closing and Hisaab | 1 | Built | No |
| Menu management | 1 | Built | No |
| Staff and settings | 1 | Built | No |
| Offline and sync | 1 | Built | No |
| Printing | 1 | Built | No |
| Demo outlet mode | 1 | Built | No |

## 3. Setup wizard

### Purpose

Set up a new outlet in about 10 minutes without a technician, a counter computer, or vendor menu entry.

### Who uses it

Owner.

### Flow

1. Enter outlet name, city, and phone number. City sets default tax rules.
2. Add the menu by menu photo extraction, manual entry, or bulk entry. Extraction rows are editable and low-confidence rows are highlighted.
3. Confirm every menu row. Nothing goes live before owner confirmation.
4. Enter the number of tables. A table map is generated.
5. Keep the default Kitchen station, or add a chai or coffee counter. Move items between stations if needed.
6. Add staff with role and 4 digit PIN.
7. Turn payment methods on or off. Cash is on by default.
8. Connect a printer if available, or skip it.
9. Finish with the guided test order: table to kitchen to bill.

### Rules

Setup progress is saved at every step and resumes after closing the app. Extraction is an interface plus manual and bulk entry: without a configured extraction endpoint, the app does not fake extraction. Prices are confirmed by the owner. Tax defaults are configurable and can be set to zero for a non-registered outlet.

### Offline behaviour

Setup data is stored on the device first in IndexedDB. Menu, tables, stations, staff, and settings sync through the outbox when a sync backend is configured and a connection is available.

### Errors

If extraction returns no rows or a row is wrong, edit it, delete it, or add the item manually. If the app closes mid-setup, reopen it and continue from the saved step.

### Acceptance criteria

A new outlet completes setup from its own menu in under 10 minutes with no technician. Every extracted row needs owner confirmation before it can be sold. FR-01 to FR-11 in the [PRD](PRD.md).

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 4. Counter POS

### Purpose

Take every order type at the counter quickly and correctly in rush hour.

### Who uses it

Cashier, owner, manager.

### Flow

1. Choose order type: dine-in, takeaway, delivery, or phone or WhatsApp.
2. Tap item tiles, use category chips, favourites and deals first, or search.
3. Choose variant, modifiers, quantity, and an item note where needed.
4. Hold the order if the customer is not ready, or recall a held order.
5. Apply discount if allowed, check service charge and tax, then send to kitchen or bill.

### Rules

Deals, variants such as half and full or size, modifiers with price changes, and free-text notes are supported. Discount by percent or amount. Above the cashier limit, a manager PIN is required and the discount is audited. Void needs a reason and appears in the owner audit list.

### Offline behaviour

Orders are written to the device first and keep working offline. They sync through the outbox on reconnect without duplicates.

### Errors

Wrong item: change quantity or remove it before sending. Discount above limit: enter a manager PIN or reduce the discount. Void without a reason is blocked.

### Acceptance criteria

One dine-in order under 30 seconds. Order to kitchen under 5 seconds when a connection path is available. FR-12 to FR-23.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 5. Tables

### Purpose

See every table at a glance and keep a running order across rounds.

### Who uses it

Waiter, cashier, owner.

### Flow

1. Open Tables to see free, occupied, bill requested, and reserved states with elapsed time.
2. Tap a table to open it or add a new round. Each round fires its own KOT.
3. Move the order to another table, merge two tables, or split the bill by item, by person, or by amount.
4. Request the bill when the table is ready to pay.

### Rules

Table state is derived from open orders, not a separate flag. Move, merge, and split are explicit actions with confirmation.

### Offline behaviour

Table orders save on the device first. State merges on reconnect when sync is configured.

### Errors

If a table was opened by mistake, close or void with a reason as the role allows. Split totals must add up to the bill total.

### Acceptance criteria

Move, merge, and split keep item, tax, and payment totals correct. A table occupied for 2 hours with no new order is visible by elapsed time. FR-24 to FR-28.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 6. Kitchen and KOT

### Purpose

Get the right items to the right station, readable at a glance.

### Who uses it

Kitchen, chai or coffee counter, cashier, waiter.

### Flow

1. Orders arrive by station. Kitchen items and counter items never mix.
2. Read table number, items, modifiers, note, and elapsed time on the card.
3. Tap Preparing, then tap Ready. Counter and waiter see the status.
4. Print a paper KOT at 58mm or 80mm where a printer is connected.

### Rules

Late orders turn chili red. Cancel or change slips carry a reason and show on screen and can print.

### Offline behaviour

KOTs are written on the device first. Honest Phase 1 limit: each device keeps billing offline and merges on reconnect. Guaranteed kitchen delivery during a full internet cut through a local relay is a Phase 2 evaluation, not a Phase 1 promise.

### Errors

If printing fails, the order stays on screen and printing can be retried. Print failure never blocks billing.

### Acceptance criteria

Order reaches the kitchen screen or KOT in under 5 seconds when a connection path is available. FR-29 to FR-33.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 7. Waiter flow

### Purpose

Let a waiter send a table order from their own phone in 3 taps: table, item, send.

### Who uses it

Waiter.

### Flow

1. Open the table list and tap the table.
2. Tap items, add modifiers or a note if needed.
3. Tap Send to Kitchen.
4. Tap Request Bill when the customer asks for the bill. The counter is alerted and the table shows bill requested.

### Rules

The waiter sees tables and orders only. No price editing, reports, or day totals in this role. Bottom navigation shows only what the role may use.

### Offline behaviour

Orders save on the waiter phone first and sync on reconnect.

### Errors

Wrong table: go back before sending, or ask the counter to move the order after sending. No connection: keep taking orders, the sync dot shows waiting.

### Acceptance criteria

Median dine-in order under 30 seconds in the waiter timing test on the real app. New staff training under 15 minutes. FR-34 to FR-36.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 8. Billing and payments

### Purpose

Bill correctly by city and payment method, and record how the customer actually paid.

### Who uses it

Cashier, owner, manager.

### Flow

1. Open the bill and check items, discount, service charge, and tax.
2. Choose payment: cash with change calculation, card, JazzCash, Easypaisa, split across methods, partial payment, or udhaar for a named regular customer.
3. Selecting the payment method recalculates tax automatically.
4. Print the receipt, share it on WhatsApp, or close with no receipt.

### Rules

Service charge is separate from tax and can be switched off. Tax is configurable per outlet by city and payment method, never hard-coded, and can be zero. As checked in December 2026, Sindh charges 8 percent on digital payments and 15 percent on cash, Punjab 8 percent on digital and 16 percent on cash. Rates are re-verified with SRB and PRA sources at launch. MezTap records payments, it does not hold customer money in Phase 1. Money is stored in paisa as integers.

### Offline behaviour

Bills and payments save on the device first, append-only, with client-generated UUIDs so a retry never duplicates a bill.

### Errors

Print failure: bill is already saved, retry print or share on WhatsApp. Wrong payment method: correct with a linked entry, do not edit history silently.

### Acceptance criteria

Tax matches the configured city and payment method rule. A zero-tax outlet bills with no forced tax line. Split and partial totals reconcile. FR-19 to FR-23, FR-52 to FR-58.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 9. Owner dashboard

### Purpose

Let the owner see live sales and cash risk from anywhere, without calling the counter.

### Who uses it

Owner, manager.

### Flow

1. Open Hisaab or the dashboard to see today: total sales, order count, average bill, cash expected in drawer, wallet and card totals, udhaar given today.
2. Check top items, busy hours, and dine-in versus takeaway versus delivery split.
3. Review discounts and voids with staff names.

### Rules

Owner sees everything. Manager has owner powers except price and staff changes, if enabled. Last sync time is shown when offline.

### Offline behaviour

Dashboard reads local data first and updates on sync. Unsynced bill count is shown to the owner.

### Errors

If numbers look stale, check the sync dot and last sync time before acting.

### Acceptance criteria

Live totals match bills and payments for the day. Discounts and voids list who did them. FR-37 to FR-40.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 10. Day closing and Hisaab

### Purpose

Close the day in under 2 minutes with cash explained, not guessed.

### Who uses it

Owner, manager.

### Flow

1. Open Hisaab and enter expenses by category, for example sabzi, doodh, gas, wages, miscellaneous, with an optional receipt photo.
2. Compare expected cash with counted cash. The difference is shown plainly.
3. Review the day summary: sales, tax collected, discounts, voids, expenses, net cash.
4. Close the day with owner or manager PIN.

### Rules

A closed day cannot be edited. Corrections are new audit entries linked to the original.

### Offline behaviour

Expenses and closing save on the device first and sync on reconnect.

### Errors

Cash difference: check discounts, voids, udhaar, and expenses in the audit list before closing. Do not force the total to match.

### Acceptance criteria

Day closing under 2 minutes. Cash difference, if any, is explained by the audit list. FR-41 to FR-44.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 11. Menu management

### Purpose

Keep items, categories, variants, modifiers, deals, and prices correct without stopping service.

### Who uses it

Owner, manager within limits.

### Flow

1. Open Menu to add or edit categories, items, variants, modifier groups, and deals.
2. Change a price. The change carries a new menu version.
3. Mark an item unavailable when it runs out.

### Rules

Price changes are audited and need the right role. Bills always store the price actually charged, so old bills never change when prices change.

### Offline behaviour

A device with an older menu keeps selling at the prices it has and updates on sync.

### Errors

Wrong price sold: fix the menu price for the next bill and record a correction entry for the affected bill if needed.

### Acceptance criteria

Versioned prices reach devices on sync. Historical bills keep charged prices. FR-48.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 12. Staff and settings

### Purpose

Give each person the right access with a PIN, no email or password for staff.

### Who uses it

Owner.

### Flow

1. Add staff with name, role, and 4 digit PIN: owner, manager, cashier, waiter, kitchen.
2. Set discount limit, service charge, tax rules, payment methods, stations, tables, and printer settings.
3. Export data as JSON or CSV from settings.

### Rules

PINs are hashed, never stored in plain text, and attempts are rate limited. Role switching on a shared device is by PIN in under 3 seconds. Every action is stamped with who did it.

### Offline behaviour

Settings save on the device first and sync when configured.

### Errors

Forgotten PIN: owner resets it. A staff member who leaves is deactivated by the owner, their past actions stay in the audit list.

### Acceptance criteria

No role can do another role restricted action without the required PIN. Export produces readable JSON and CSV. See [Security](SECURITY.md).

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 13. Offline and sync

### Purpose

Billing never stops during load-shedding or weak internet.

### Who uses it

All roles.

### Flow

1. Keep taking orders and payments as normal. The sync dot is green when synced and yellow when waiting.
2. On reconnect, the outbox syncs automatically where a backend is configured.
3. Owner checks unsynced bill count in Hisaab.

### Rules

Offline-first IndexedDB with an outbox queue. Client-generated UUIDs, append-only orders and payments, versioned menu. Sync adapter is local-only now and Supabase-ready. See [Architecture](ARCHITECTURE.md).

### Offline behaviour

This is the offline behaviour. Honest limit in the kitchen section above applies: local relay during a full internet cut is Phase 2 evaluation.

### Errors

Yellow dot for a long time: check connection, keep billing, do not delete app data. Unsynced bills are listed for the owner.

### Acceptance criteria

Billing continues with internet disconnected. All offline bills sync without duplicates on reconnect. FR-45 to FR-51.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 14. Printing

### Purpose

Print receipts and KOTs where a printer exists, and never block billing where it does not.

### Who uses it

Cashier, kitchen, owner.

### Flow

1. Connect a Web Bluetooth ESC/POS thermal printer, 58mm or 80mm, from settings where the browser supports it.
2. Print receipt or KOT from the bill or kitchen card.
3. If Bluetooth printing is unavailable or fails, use browser print fallback, WhatsApp receipt, or the kitchen screen.

### Rules

Printer is optional. Receipt shows outlet name, bill number, items, tax line, payment method, and a thank-you line, with a small Bill by MezTap line at the foot.

### Offline behaviour

Print jobs retry from saved bills and KOTs. The bill is saved before printing is attempted.

### Errors

Printer not found: bill is saved, reconnect the printer and reprint, or share on WhatsApp. Reprint and void need a reason.

### Acceptance criteria

Print failure never blocks billing. 58mm and 80mm layouts stay readable. FR-22, FR-23, FR-33, NFR-07.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 15. Demo outlet mode

### Purpose

Let owners, staff, and pitch videos test the real app on clearly labelled seed data.

### Who uses it

Owner, cashier, waiter, kitchen, for testing and demos.

### Flow

1. Open demo outlet mode from the app entry screen.
2. Use the seed menu, tables, and staff to run setup, order, kitchen, bill, and hisaab flows.
3. Exit demo mode before entering real outlet data.

### Rules

Demo data is labelled demo everywhere it appears. It is seed data for testing and pitch videos, never presented as a real outlet or real customers. Demo bills are not real sales.

### Offline behaviour

Demo mode runs locally on the device like the real app, including offline behaviour.

### Errors

If demo and real data could be confused, stop, exit demo mode, and check the outlet name and demo label before billing.

### Acceptance criteria

Every demo screen is labelled. No demo figure is reported as real sales. See [Marketing](MARKETING.md) honesty rules.

### Status and history

Phase 1, built 22 December 2026, not yet pilot tested. See [Changelog](CHANGELOG.md), 22 December 2026 entry.

## 16. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | First feature register: 13 Phase 1 feature areas using the Blueprint section 19.2 template, status built and not yet pilot tested |
