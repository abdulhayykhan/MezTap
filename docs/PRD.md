# MezTap Product Requirements Document

| Field | Value |
| --- | --- |
| Document | Product Requirements Document |
| Version | 1.0 |
| Status | Phase 1 scope locked for validation, 22 December 2026 |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [Brand Guide](BRAND.md), [Design](DESIGN.md), [Roadmap](ROADMAP.md), [Validation](VALIDATION.md), [README](../README.md) |

## Contents

1. Purpose
2. Customer and problem
3. Product promise and success numbers
4. Roles and permissions
5. Phase 1 scope
6. Functional requirements
7. Offline requirements
8. Payments and tax requirements
9. Non-functional requirements
10. Acceptance criteria
11. Out of scope
12. Open decisions
13. Change log

## 1. Purpose

This document defines what MezTap Phase 1 must do, for whom, and how success is measured. The [Blueprint](BLUEPRINT.md) is the source of product truth. This PRD turns the blueprint into testable requirements. Where this document and the blueprint disagree, the blueprint wins and this document is corrected in the same commit.

MezTap is a mobile-first POS and restaurant operating system for small cafes and fast food outlets in Pakistan. It is set up once in about 10 minutes from a photo of the menu, then run every day from the phones the staff already have.

## 2. Customer and problem

### 2.1 First segment

Small cafes and fast food outlets in Karachi first:

- 1 branch, 5 to 20 tables, 3 to 10 staff
- Dine-in plus takeaway, with some phone or WhatsApp delivery
- Owner is not always at the counter
- Staff already carry Android phones

Later segments are desi restaurants, coffee and bakery cafes, cloud kitchens, then multi-branch chains. Phase 1 is designed only for the first segment, but the data model must not block the later ones.

Not the first customer: roadside dhabas that will not pay monthly, and large chains already locked into another system.

### 2.2 Problems to solve

1. In rush hour, paper orders are written wrong, reach the kitchen late, or never reach it.
2. The owner cannot see live sales, discounts, or deleted bills when away from the counter.
3. At day end, cash rarely tallies and nobody can prove where the difference went.
4. Existing POS software needs a counter computer, a technician visit, vendor menu entry, staff training, and a monthly fee that feels heavy for a small outlet.
5. Internet and power cuts are normal. A system that stops billing when the connection drops is not usable.

## 3. Product promise and success numbers

MezTap wins on setup and speed, not on the longest feature list.

| Measure | Target | Verified by |
| --- | --- | --- |
| One-time setup | Under 10 minutes | Timed setup with a real menu card, [Validation](VALIDATION.md) |
| One dine-in order | Under 30 seconds | Waiter timing test, [Validation](VALIDATION.md) |
| Order to kitchen screen or KOT | Under 5 seconds | Pilot observation in a real rush |
| Day closing | Under 2 minutes | Pilot observation at day end |
| New staff training | Under 15 minutes | Pilot observation with a new staff member |

If these numbers are met in a real rush, the product sells. If they are not, more features will not save it.

## 4. Roles and permissions

| Role | Device | Can do | Cannot do |
| --- | --- | --- | --- |
| Owner | Phone, laptop | Everything, live sales, reports, staff, prices, day closing | Nothing restricted |
| Manager | Phone | Owner powers except price and staff changes, if enabled | Change prices or staff |
| Cashier | Counter phone or tablet | Orders, billing, payments, discounts within limit | Discount above limit without manager PIN, price changes, reports beyond the day |
| Waiter | Own phone | Table orders, add items, request bill | Price editing, reports, day totals |
| Kitchen | Kitchen phone or tablet | See KOTs, mark preparing and ready | Billing, prices, reports |

Rules:

- Role switching on a shared device is by 4 digit PIN, in under 3 seconds.
- Staff never need an email address or password. The owner account uses proper authentication.
- Every action is stamped with who did it, on which device, and when.
- Discount above the cashier limit, bill void, refund, and price change always need the required PIN and always write an audit entry.

## 5. Phase 1 scope

Phase 1 has 7 screens. Everything else waits.

| Screen | Purpose | Primary user |
| --- | --- | --- |
| Setup wizard | Outlet live in about 10 minutes from a menu photo | Owner |
| Counter POS | Take and bill every order type | Cashier |
| Tables | Visual table map and table orders | Waiter, cashier |
| Kitchen screen and KOT | Orders by station, preparing and ready | Kitchen |
| Waiter phone | Table orders and bill requests | Waiter |
| Owner dashboard | Live sales and audit visibility | Owner |
| Day closing and Hisaab | Cash tally, expenses, day summary | Owner, manager |

Phase 2 adds recipes, inventory, suppliers, staff attendance and wages, customer history, and a view-only QR menu. Phase 3 adds QR and online ordering, WhatsApp ordering, platform orders subject to partner API access, riders, loyalty, reservations, multi-branch, and tax authority e-invoicing after certification requirements are confirmed. Detail is in the [Roadmap](ROADMAP.md).

## 6. Functional requirements

Requirements are numbered for traceability into FEATURES.md and TESTING.md when those documents are written.

### 6.1 Setup wizard

- FR-01: The wizard collects outlet name, city, and phone number. City sets the default tax rules.
- FR-02: The owner photographs the menu card or uploads a PDF. Extraction returns categories, items, and prices in an editable list. Low-confidence rows are highlighted.
- FR-03: Nothing from extraction goes live until the owner confirms every row.
- FR-04: If there is no menu card, the owner picks a template (cafe, fast food, chai and snacks, pizza, BBQ), ticks what is sold, and adjusts prices by typing or voice.
- FR-05: The owner enters the number of tables and a table map is generated. Table names can be renamed later.
- FR-06: Kitchen is the default station. A chai or coffee counter station can be added. Items are auto-assigned by category and can be moved with one tap.
- FR-07: Each staff member gets a role and a 4 digit PIN.
- FR-08: Cash payment is on by default. Card, JazzCash, and Easypaisa are toggled on if accepted.
- FR-09: Printer connection is optional and skippable. The kitchen screen works without any printer.
- FR-10: The wizard ends with a guided test order: table to kitchen to bill.
- FR-11: Setup progress is saved at every step. Closing the app mid-setup resumes where it stopped.

### 6.2 Counter POS

- FR-12: Order types are dine-in, takeaway, delivery, and phone or WhatsApp.
- FR-13: Items are large tiles with photo, name, and price. Categories are horizontal chips. Favourites and deals come first. Search and voice search are always visible.
- FR-14: Deals and combos, half and full, and size variants are supported.
- FR-15: Modifiers with price changes are selectable chips, for example extra cheese, less spicy, no onion. A free-text note per item is supported, for example kam mirch.
- FR-16: Quantity changes use large plus and minus buttons.
- FR-17: An order can be held and recalled.
- FR-18: Discount by percent or amount. Above the cashier limit, a manager PIN is required and the discount is audited.
- FR-19: Service charge can be toggled and is separate from tax.
- FR-20: Tax is calculated automatically by city and payment method, see section 8.
- FR-21: Payments include cash with change calculation, card, JazzCash, Easypaisa, split payment across methods, partial payment, and udhaar for a named regular customer.
- FR-22: The bill can be printed, sent as a WhatsApp receipt, or closed with no receipt.
- FR-23: Bill reprint and void require a reason. Voids appear in the owner audit list.

### 6.3 Tables

- FR-24: The table map shows free, occupied, bill requested, and reserved states.
- FR-25: A table order stays open across multiple rounds. Each round fires its own KOT.
- FR-26: An order can move to another table. Two tables can merge.
- FR-27: A bill can split by item, by person, or by amount.
- FR-28: Each occupied table shows elapsed time, so a table occupied for 2 hours with no new order is visible.

### 6.4 Kitchen screen and KOT

- FR-29: Orders arrive by station. Kitchen items and chai or coffee counter items never mix.
- FR-30: Each order card shows table number, items, modifiers, note, and elapsed time in large type. Late orders turn chili red.
- FR-31: One tap marks Preparing. One tap marks Ready. Counter and waiter see the status immediately when a connection path is available.
- FR-32: A cancel or change slip with a reason is shown on screen and can print.
- FR-33: Paper KOT printing to a 58mm or 80mm thermal printer is supported for outlets that want paper.

### 6.5 Waiter phone

- FR-34: The waiter sees the table list, opens a table, adds items, and sends to the kitchen in 3 taps: table, item, send.
- FR-35: Request bill alerts the counter and marks the table bill requested.
- FR-36: The waiter never sees price editing, reports, or day totals.

### 6.6 Owner dashboard

- FR-37: Live today shows total sales, order count, average bill, cash expected in drawer, wallet and card totals, and udhaar given today.
- FR-38: Top items today, busy hours, and dine-in versus takeaway versus delivery split are shown.
- FR-39: Discounts and voids are listed with staff names.
- FR-40: The dashboard works from anywhere, updates in real time when online, and shows last sync time when not.

### 6.7 Day closing and Hisaab

- FR-41: Expected cash versus counted cash is shown with the difference stated plainly.
- FR-42: Expenses can be entered by category, for example sabzi, doodh, gas, wages, miscellaneous, with an optional receipt photo.
- FR-43: The day summary shows sales, tax collected, discounts, voids, expenses, and net cash.
- FR-44: The day closes with an owner or manager PIN. A closed day cannot be edited, only corrected with an audit entry.

## 7. Offline requirements

- FR-45: Every order, payment, and KOT is written to the device first, then synced.
- FR-46: Every record carries a client-generated UUID, so a retry never creates a duplicate bill.
- FR-47: Orders and payments are append-only. Corrections are new entries linked to the original.
- FR-48: Menu and price changes carry a version number. A device with an older menu keeps selling at the prices it has and updates on sync. The bill always stores the price actually charged.
- FR-49: Table state is derived from open orders, not stored as a separate flag.
- FR-50: Sync status is always visible as a simple green or yellow dot. Unsynced bill count is shown to the owner. No technical words for staff.
- FR-51: Honest Phase 1 limit: each device keeps billing offline and everything merges on reconnect. Guaranteed kitchen delivery during a full internet cut through a local relay is a Phase 2 evaluation and is not promised in Phase 1.

## 8. Payments and tax requirements

- FR-52: Accepted payment methods are cash, card, JazzCash, Easypaisa, Raast QR, split and partial payments, and udhaar.
- FR-53: MezTap records payments. It does not hold customer money in Phase 1.
- FR-54: Restaurant sales tax depends on province and payment method. As checked in December 2026, Sindh charges 8 percent on digital payments and 15 percent on cash, and Punjab charges 8 percent on digital payments and 16 percent on cash. Rates are re-verified with SRB and PRA sources at launch, kept configurable per outlet, and never hard-coded.
- FR-55: Selecting the payment method recalculates tax automatically. The bill shows the tax line clearly.
- FR-56: Tax-exempt and non-registered outlets can set tax to zero. MezTap must not force a tax the outlet does not charge.
- FR-57: Service charge is separate from tax and can be switched off.
- FR-58: Money is stored in paisa as integers, never as floating point. The UI shows the Rs prefix with tabular numbers and no rupee decimals.

## 9. Non-functional requirements

- NFR-01: Mobile first. Every role works one-handed on a low-end Android phone on a weak connection. First load is light and the app opens from cache after install.
- NFR-02: Installable PWA from a link or QR code. No Play Store wait for the pilot.
- NFR-03: The same PWA expands on tablet, desktop, and laptop. Desktop is never a separate product and no feature is desktop-only.
- NFR-04: Tenant isolation is enforced in the database with Row Level Security. Every business table carries outlet_id. One outlet can never read another outlet data.
- NFR-05: Staff PINs are hashed, never stored in plain text, and PIN attempts are rate limited.
- NFR-06: Daily automatic backup and one-tap data export for the owner. The outlet data belongs to the outlet.
- NFR-07: Print failure never blocks billing. The bill is saved first and printing can be retried.
- NFR-08: Product copy is Roman Urdu by default with clear icons and an English toggle, decided 22 December 2026, see Decisions D-21. Documentation stays English.
- NFR-09: Honest infrastructure constraint: free tiers can pause under quota. That is acceptable for a pilot with a handful of outlets and unacceptable for paying customers at scale. Paid infrastructure is budgeted from subscription revenue before public launch, and no outlet is charged until the service is dependable.

## 10. Acceptance criteria

Phase 1 is accepted for pilot when all of these hold in a real outlet, not only in a demo:

1. A new outlet completes setup from its own menu photo in under 10 minutes with no technician.
2. A waiter sends a dine-in order to the kitchen in under 30 seconds during a rush.
3. The order reaches the kitchen screen or KOT in under 5 seconds when a connection path is available.
4. Day closing completes in under 2 minutes and the cash difference, if any, is explained by the audit list.
5. A new staff member takes a correct order after under 15 minutes of training.
6. Billing continues with the internet disconnected, and all offline bills sync without duplicates on reconnect.
7. Discount above limit and bill void are impossible without the required PIN and reason, and both appear in the owner audit list.
8. Tax on the bill matches the configured city and payment method rule, and a zero-tax outlet bills with no tax line forced.

## 11. Out of scope

Explicitly not in Phase 1: inventory, recipes, supplier purchases, Foodpanda integration, loyalty, reservations, multi-branch, accounting, tax authority e-invoicing. The data model must allow all of them without a rewrite.

## 12. Open decisions

These need an explicit decision before the related work starts. They are tracked in [Decisions](DECISIONS.md).

1. Domain purchase, if a clean domain is verified available. No spending without approval.
2. Language: decided 22 December 2026, Roman Urdu default with English toggle, see Decisions D-21.
3. Pilot outlets: 5 candidate cafes or fast food outlets with warm introductions.
4. Printer priority, Bluetooth thermal first or LAN first, decided from pilot outlet hardware.
5. Pricing final check: Rs 999 Counter is a hypothesis until 10 owners react to it.
6. Repository visibility: public for portfolio value with a proprietary licence, or private while unlaunched.

## 13. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | First PRD: Phase 1 scope, roles, numbered functional, offline, payment and tax, and non-functional requirements, acceptance criteria tied to blueprint targets |

