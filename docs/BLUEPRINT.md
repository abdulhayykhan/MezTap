# MezTap Blueprint

**Tagline:** Table se kitchen tak, aik tap mein.

**One line:** MezTap is a mobile-first POS and restaurant operating system for small cafes and fast food outlets in Pakistan, set up once in about 10 minutes from a photo of the menu, then run every day from the phones the staff already have.

**Status:** Blueprint locked for discussion on 22 December 2026. No build started yet.
**Repository:** https://github.com/abdulhayykhan/MezTap
**Author:** [Abdul Hayy Khan](https://abdulhayykhan.dev)

---

## 1. The problem

Small cafes and fast food outlets in Pakistan run on paper KOTs, memory, and trust.

- In rush hour, orders are written wrong, reach the kitchen late, or never reach it.
- The owner is often not at the counter and cannot see live sales, discounts, or deleted bills.
- At day end, cash rarely tallies and nobody can prove where the difference went.
- Existing POS software usually needs a counter computer, a technician visit, menu entry by the vendor, staff training, and a monthly fee that feels heavy for a small outlet.
- Internet and power cuts are normal, so a system that stops billing when the connection drops is not usable.

## 2. The customer

### First segment, locked

Small cafes and fast food outlets in Karachi first.

- 1 branch
- 5 to 20 tables
- 3 to 10 staff
- Dine-in plus takeaway, with some phone or WhatsApp delivery
- Owner is not always at the counter
- Staff already carry Android phones

### Later segments

Desi restaurants, coffee and bakery cafes, cloud kitchens, then multi-branch chains. The core must not block these, but Phase 1 is designed only for the first segment.

### Not the first customer

Roadside dhabas that will not pay monthly, and large chains already locked into another system. Both waste the pilot.

## 3. The promise

MezTap wins on setup and speed, not on the longest feature list.

1. **Live in about 10 minutes.** Upload a photo of the menu card. Items, categories, and prices are extracted automatically. The owner only confirms.
2. **Order in 3 taps.** Table, item, send. The order is in the kitchen.
3. **Every phone is a terminal.** Waiter, counter, kitchen, and owner each use the phone already in their pocket.
4. **Billing never stops.** Offline first. Orders save on the device and sync when the internet returns.
5. **Owner sees everything.** Live sales, cash that should be in the drawer, discounts, and deleted bills, from anywhere.

### Success numbers, fixed before building

| Measure | Target |
| --- | --- |
| One-time setup | Under 10 minutes |
| One dine-in order | Under 30 seconds |
| Order to kitchen screen or KOT | Under 5 seconds |
| Day closing | Under 2 minutes |
| New staff training | Under 15 minutes |

If these numbers are met in a real rush, the product sells. If they are not, more features will not save it.

## 4. Setup, the headline feature

One-time setup is a guided wizard on the owner's phone. No technician, no computer, no setup fee.

1. **Outlet basics.** Name, city, phone number. City sets the default tax rules.
2. **Menu photo.** The owner photographs the menu card or uploads a PDF. AI extraction returns categories, items, and prices in an editable list. Low-confidence rows are highlighted. Nothing goes live until the owner confirms every row.
3. **Menu template fallback.** If there is no menu card, pick a template: cafe, fast food, chai and snacks, pizza, BBQ. Tick what is sold, adjust prices by typing or voice.
4. **Tables.** Enter the number of tables. A table map is generated. Names like T1 to T12 can be renamed later.
5. **Stations.** Kitchen by default. Add a chai or coffee counter only if it exists. Items are auto-assigned by category and can be moved with one tap.
6. **Staff PINs.** Owner, cashier, waiter, kitchen. Each person gets a 4 digit PIN. No email or password for staff.
7. **Payments.** Cash on by default. Card, JazzCash, and Easypaisa toggled on if accepted.
8. **Printer, optional.** Connect a Bluetooth thermal printer if available, or skip. The kitchen screen works without any printer.
9. **Test order.** The wizard ends with a guided test order so the owner sees table to kitchen to bill before the first real customer.

Setup progress is saved at every step. Closing the app mid-setup resumes where it stopped.

## 5. Mobile-first design rules

Mobile is the primary device. Desktop is the same app expanded, never a separate product.

- Bottom navigation with only 4 tabs: Orders, Tables, Menu, Hisaab.
- One-hand use. Primary actions sit in thumb reach at the bottom of the screen.
- Large item tiles with photo, name, and price. No small text lists at the counter.
- Sticky total bar on every order screen, with one large primary button: Send to Kitchen, or Bill.
- Favourites and deals first, categories as horizontal chips, search and voice search always visible.
- Quantity with large plus and minus buttons. Modifiers as big selectable chips, for example extra cheese, less spicy, no onion.
- Sync status shown as a simple green or yellow dot. No technical words for staff.
- Works on a low-end Android phone on a weak connection. First load must be light, and the app must open from cache after install.
- Installable PWA from a link or QR code. No Play Store wait for the pilot.
- Roman Urdu labels with clear icons by default, with an English toggle. Decided 22 December 2026, see Decisions D-21. Cafe-standard words such as Order, Table, Kitchen, Bill, Cash, and Card stay unchanged in both languages.

### Desktop and laptop

The same PWA expands on a larger screen:

- Left: menu grid. Centre: table map. Right: current bill panel.
- Keyboard shortcuts for search, quantity, discount, and payment.
- USB and LAN thermal printer support at the counter.
- Owner reports and menu editing are most comfortable here, but never desktop-only.

### Tablet

A counter tablet is the sweet spot for busy outlets. The layout is the desktop layout with touch targets kept large.

## 6. Roles

| Role | Device | Can do |
| --- | --- | --- |
| Owner | Phone, laptop | Everything, live sales, reports, staff, prices, day closing |
| Cashier | Counter phone or tablet | Orders, billing, payments, discounts within limit |
| Waiter | Own phone | Table orders, add items, request bill |
| Kitchen | Kitchen phone or tablet | See KOTs, mark preparing and ready |
| Manager | Phone | Owner powers except price and staff changes, if enabled |

Role switching on a shared device is by PIN, in under 3 seconds. Every action is stamped with who did it.

## 7. Phase 1 scope, the core that earns money

Phase 1 has 7 screens. Everything else waits.

### 7.1 Setup wizard

As described in section 4.

### 7.2 Counter POS

- Order types: dine-in, takeaway, delivery, phone or WhatsApp.
- Item tiles, categories, deals and combos, half and full, size variants.
- Modifiers with price changes, and a free-text note per item, for example kam mirch.
- Hold and recall an order.
- Discount by percent or amount. Above the cashier limit, a manager PIN is required.
- Service charge toggle.
- Tax calculated automatically by city and payment method, see section 10.
- Payments: cash with change calculation, card, JazzCash, Easypaisa, split payment across methods, partial payment, and udhaar for a named regular customer.
- Bill print, WhatsApp receipt, or no receipt.
- Reprint and void a bill only with a reason. Voids appear in the owner audit list.

### 7.3 Tables

- Visual table map: free, occupied, bill requested, reserved.
- Open a table, keep adding items across multiple rounds. Each round fires its own KOT.
- Move an order to another table. Merge two tables. Split a bill by item, by person, or by amount.
- Table timer, so a table occupied for 2 hours with no new order is visible.

### 7.4 Kitchen screen and KOT

- Orders arrive by station. Kitchen items and chai or coffee counter items never mix.
- Large cards: table number, items, modifiers, note, elapsed time. Late orders turn red.
- One tap: Preparing. One tap: Ready. Counter and waiter see the status instantly.
- Cancel or change slip with a reason, printed or shown on screen.
- Paper KOT printing to a thermal printer for outlets that want paper.

### 7.5 Waiter phone

- Table list, open table, add items, send to kitchen.
- Request bill button that alerts the counter.
- Waiter sees only tables and orders, never prices editing, reports, or day totals.

### 7.6 Owner dashboard

- Live today: total sales, order count, average bill, cash expected in drawer, wallet and card totals, udhaar given today.
- Top items today, busy hours, dine-in versus takeaway versus delivery split.
- Discounts and voids list with staff names.
- Works from anywhere, updates in real time when online, shows last sync time when not.

### 7.7 Day closing and Hisaab

- Expected cash versus counted cash, difference shown plainly.
- Expenses entry: sabzi, doodh, gas, wages, miscellaneous, with photo of receipt optional.
- Day summary: sales, tax collected, discounts, voids, expenses, net cash.
- Close the day with owner or manager PIN. A closed day cannot be edited, only corrected with an audit entry.

### Explicitly not in Phase 1

Inventory, recipes, supplier purchases, Foodpanda integration, loyalty, reservations, multi-branch, accounting, tax authority e-invoicing. The data model must allow all of them without a rewrite.

## 8. Phase 2, the profit layer

This is where MezTap stops being a billing app and starts protecting profit.

- **Recipes.** Each dish lists its ingredients and quantities. Suggested recipe templates for common cafe and fast food items, edited by the owner.
- **Inventory.** Stock in, stock out by sale, low stock alerts, wastage entry with reason, expiry dates for milk, bread, and meat.
- **Supplier purchases.** Purchase entry with supplier name, amount paid, and udhaar balance per supplier.
- **Dish profit report.** Selling price minus ingredient cost per dish, and which dishes actually make money.
- **Staff.** Attendance by PIN, wages, advances, staff meals recorded instead of disappearing.
- **Customers.** Customer list from delivery and udhaar, order history, WhatsApp bill and khata reminder.
- **QR menu.** The same menu becomes a QR menu for tables. View only in Phase 2, ordering in Phase 3.

## 9. Phase 3, the growth layer

- QR table ordering and own online ordering page, commission free.
- WhatsApp ordering flow.
- Foodpanda and similar platform orders into the same kitchen queue, subject to partner API access. Manual entry mode until access is granted.
- Delivery riders: assign, cash collected, rider balance at day end.
- Loyalty points and simple offers, for example every 10th chai free.
- Reservations and waiting list.
- Multi-branch: one owner login, branch comparison, central menu with branch prices.
- Tax authority integration: SRB, PRA, FBR, or KPRA e-invoicing with invoice number and QR code on the receipt, once certification requirements are confirmed.
- AI owner assistant in plain language: what sold most this week, where is cash leaking, what to stock before the weekend. Answers only from the outlet's own data.

## 10. Payments and tax

- Cash, card, JazzCash, Easypaisa, Raast QR, split and partial payments, udhaar.
- MezTap records payments. It does not hold customer money in Phase 1.
- Restaurant sales tax in Pakistan depends on province and payment method. As checked in December 2026, Sindh charges 8 percent on digital payments and 15 percent on cash, and Punjab charges 8 percent on digital payments and 16 percent on cash. Rates must be re-verified with SRB and PRA sources at launch and kept configurable per outlet, never hard-coded.
- Selecting the payment method recalculates tax automatically. The bill shows the tax line clearly.
- Tax-exempt and non-registered outlets can set tax to zero in setup. MezTap must not force a tax the outlet does not charge.
- Service charge is separate from tax and can be switched off.

## 11. Offline and sync

Load-shedding and weak internet are design inputs, not edge cases.

- Every order, payment, and KOT is written to the device first, then synced.
- Client-generated UUIDs on every record, so a retry never creates a duplicate bill.
- Orders and payments are append-only. Corrections are new entries linked to the original, which keeps the audit trail honest and sync conflicts rare.
- Menu and price changes carry a version number. A device with an older menu keeps selling at the prices it has and updates on sync. The bill always stores the price actually charged.
- Table state is derived from open orders, not stored as a separate flag that can disagree between devices.
- Devices on the same outlet Wi-Fi should keep working together during an internet cut. A local relay is a Phase 2 evaluation. Phase 1 guarantee is narrower and must be stated honestly: each device keeps billing offline and everything merges on reconnect, with the kitchen screen receiving orders when any connection path is available.
- Sync status is always visible as a simple dot, and unsynced bill count is shown to the owner.

## 12. Printing

- Thermal receipt and KOT printing, 58mm and 80mm.
- Bluetooth printer from phone or tablet. USB and LAN printer from desktop or counter tablet.
- Printer is optional. The kitchen screen and WhatsApp receipt cover outlets with no printer.
- Print failure never blocks billing. The bill is saved first, printing can be retried.
- Receipt shows outlet name, bill number, items, tax line, payment method, and a thank-you line. Tax authority invoice number and QR join in Phase 3.

## 13. Technical architecture

Chosen for speed of building, low running cost at pilot scale, and no card requirement during the pilot.

| Layer | Choice | Why |
| --- | --- | --- |
| App | React, TypeScript, Vite, Tailwind, installable PWA | One codebase for phone, tablet, desktop. Fast to build, easy to update. |
| Local data | IndexedDB with an outbox queue | Offline orders and payments with reliable retry. |
| Backend | Supabase Postgres, Auth, Realtime, Row Level Security | Multi-tenant data with tenant isolation enforced in the database. |
| Hosting | Vercel | Same-origin hosting, free tier for the pilot. |
| Menu extraction | Vision AI model with human confirmation | Menu photo to items and prices. The owner confirms every row, so an extraction error never silently goes live. |
| Realtime | Supabase Realtime channels per outlet | Kitchen, counter, waiter, and owner stay in sync. |

Honest constraint: free tiers can pause under quota. That is acceptable for a pilot with a handful of outlets and unacceptable for paying customers at scale. Paid infrastructure is budgeted from subscription revenue before public launch, and no outlet is charged until the service is dependable.

### Core data model

- `outlets`, `users`, `staff_pins`, `devices`
- `categories`, `menu_items`, `item_variants`, `modifier_groups`, `modifiers`, `deals`
- `tables`, `stations`
- `orders`, `order_items`, `order_events`, `kots`
- `payments`, `customers`, `udhaar_entries`
- `expenses`, `day_closings`
- `audit_log` for discounts, voids, price changes, and PIN overrides
- Phase 2 adds `ingredients`, `recipes`, `stock_movements`, `suppliers`, `purchases`, `attendance`, `wages`

Every business table carries `outlet_id`. Row Level Security ensures one outlet can never read another outlet's data. Money is stored in paisa as integers, never as floating point.

### Security

- Staff PINs are hashed, never stored in plain text. PIN attempts are rate limited.
- Owner account uses proper authentication. Staff never need email.
- Discount, void, refund, and price change permissions are role based and always audited.
- Daily automatic backup and one-tap data export for the owner. The outlet's data belongs to the outlet.
- No customer money passes through MezTap in Phase 1, which keeps payment compliance light.

## 14. Pricing

Competitor prices checked in December 2026 for reference: HisaabPOS from Rs 1,000 per month, Bawarchi from about Rs 1,500 per month, Pakrox Resto Rs 2,500 per month or Rs 35,000 one time plus Rs 2,000 setup and training, Munshi Rs 6,000 per month. Several competitors charge setup or menu entry separately. MezTap charges none.

| Plan | Price | Includes |
| --- | --- | --- |
| Trial | Free, 14 days, no card | Full Phase 1, own menu, own data |
| Counter | Rs 999 per month | Phase 1 complete, 1 outlet, unlimited staff PINs, unlimited orders |
| Profit | Rs 2,499 per month | Counter plus Phase 2 inventory, recipes, suppliers, staff wages, QR menu |
| Growth | To be priced at Phase 3 | Online ordering, delivery, loyalty, multi-branch, tax integration |

Sales line for Counter: roz aik chai ki qeemat mein poora system. One cup of tea a day.

Payment for MezTap itself by JazzCash, Easypaisa, or bank transfer. No card required, because the customer often does not have one. Annual plan at 10 months price once retention is proven.

## 15. Validation and go to market

Build nothing large before talking to owners. Finals come first, this sequence starts after.

1. **10 owner conversations.** Small cafes and fast food outlets in Karachi. Ask about rush hour order mistakes, day-end cash tally, current system and its cost, and who they trust at the counter. Do not pitch features. Record exact words.
2. **Menu photo test.** Photograph 10 real menu cards and test extraction accuracy. Target: at least 90 percent of items and prices correct before owner confirmation.
3. **Prototype test.** Clickable mobile prototype of the 3-tap order. Put it in a waiter's hand during a quiet hour and time the order.
4. **Pilot, 3 outlets.** Free during pilot, in exchange for daily feedback and permission to observe one rush hour per week. Success is the section 3 numbers in a real rush, plus the owner opening the dashboard unprompted.
5. **First 10 paying outlets.** Walk-in demo using the outlet's own menu, set up live in front of the owner in about 10 minutes. The demo is the setup.
6. **Referrals.** Every happy outlet knows five others on the same street. One free month for a referral that pays.

### What would kill the idea, checked early

- Owners will not pay monthly at any price that covers support.
- Staff refuse phones and insist on paper.
- Menu extraction is too inaccurate on real, messy menu cards.
- Printer problems create more support load than one person can carry.

Each has a test above before serious building.

## 16. Roadmap

Relative weeks, starting after finals and after validation step 1.

| Weeks | Milestone |
| --- | --- |
| 1 to 2 | Owner conversations, menu extraction test, clickable prototype |
| 3 to 6 | Phase 1 build: setup wizard, POS, tables, kitchen, waiter, owner dashboard, day closing, offline sync |
| 7 to 8 | Pilot in 3 outlets, fix rush-hour problems only |
| 9 to 10 | Printing hardening, audit and reports polish, first paying outlets |
| 11 to 16 | Phase 2: recipes, inventory, suppliers, staff, QR menu |
| After | Phase 3 by customer demand, not by feature envy |

## 17. Open decisions

1. Domain and trademark: confirm meztap.com, meztap.pk, and getmeztap.com availability at a registrar, check Play Store and social handles, then buy only the cheapest clean option.
2. Language: decided 22 December 2026. Roman Urdu is the app default with an English toggle, see Decisions D-21. Documentation stays English.
3. Pilot outlets: name 5 candidate cafes or fast food outlets where a warm introduction exists.
4. Printer priority: Bluetooth thermal first for phone counters, or LAN first for fixed counters. Decide from pilot outlet hardware.
5. Pricing final check: Rs 999 Counter is a hypothesis until 10 owners react to it.
6. Repo visibility: the GitHub repository is currently public and empty. Decide public for portfolio value with a proprietary licence, or private while the business is unlaunched.

## 18. Risks and honest limits

- **Support load.** Small outlets will call during rush hour. The product must be simple enough that most calls never happen, and support hours must be stated plainly.
- **Trust.** Owners hand over their real sales data. Export, backup, and clear privacy terms are features, not paperwork.
- **Tax integration.** SRB, PRA, and FBR e-invoicing each have their own certification path. Phase 1 records tax correctly. Phase 3 integrates only after requirements are confirmed from the authority, not from competitor claims.
- **Foodpanda access.** Partner API access is not guaranteed. Manual entry mode must be good enough on its own.
- **Free tier limits.** Pilot infrastructure is free and can pause. Paying outlets need paid infrastructure funded by subscriptions.
- **Name clearance.** MezTap had no restaurant POS in a preliminary search in December 2026. That is not a trademark clearance. Domain, Play Store, and trademark checks are still pending.

## 19. Documentation standard

Proper documentation is a product requirement, not an afterthought. Every feature, screen, workflow, decision, and release is documented. A feature is not done until its documentation is done in the same commit.

### 19.1 Documentation set

```text
README.md                  Product overview, status, screenshots, documentation index
docs/
  BLUEPRINT.md             This document, the single source of product truth
  BRAND.md                 Brand guide: logo, colour, typography, voice, asset register
  PRD.md                   Requirements per phase, with acceptance criteria
  ARCHITECTURE.md          System design, data model, offline and sync design
  DESIGN.md                Design system with exact verified values, mobile first
  USER-GUIDE.md            Owner, cashier, waiter, and kitchen guide with screenshots
  FEATURES.md              Feature register: status, phase, owner, doc link per feature
  DECISIONS.md             Decision log: date, decision, reason, alternatives rejected
  SECURITY.md              Roles, PINs, tenant isolation, audit, backup and export
  PRIVACY.md               What data is collected, why, retention, owner rights
  TERMS.md                 Subscription terms, support hours, data ownership
  ROADMAP.md               Phases and milestones, kept current
  VALIDATION.md            Owner interviews, extraction and timing tests, pilot metrics, gates
  CHANGELOG.md             Every release, dated, in plain language
  TESTING.md               Test plan and evidence per release, including rush-hour pilot results
  SUPPORT.md               Common problems and fixes, written for outlet staff
```

### 19.2 Per-feature documentation template

Every feature entry in FEATURES.md, and every feature section in the PRD and user guide, covers:

1. Purpose: the outlet problem it solves, in one line.
2. Who uses it: owner, cashier, waiter, or kitchen.
3. Flow: step by step, with mobile and desktop screenshots.
4. Rules: limits, permissions, PIN requirements, tax or money effects.
5. Offline behaviour: what works without internet, what syncs later.
6. Errors: what the user sees when something fails, and how to recover.
7. Acceptance criteria: the checks that prove it works, including timing targets from section 3.
8. Status and history: phase, release version, changelog link.

### 19.3 Rules

- Documentation updates ship in the same commit as the change they describe. No exceptions for user-facing behaviour, data model, workflow, pricing, or status changes.
- English only in all project documentation. No em dashes. Author credit uses the full name linked to https://abdulhayykhan.dev.
- Industrial professional format: document control metadata, table of contents, numbered sections, professional tables, related documents, and a change log per document.
- Exact values only. Prices, tax rates, timing targets, and design tokens are verified against the live product or source before they are written. Nothing is documented from memory.
- Screenshots are real captures from the running app on a phone and on desktop, refreshed whenever the screen changes. Rendered mockups are labelled as mockups, never presented as real captures.
- Decisions are recorded when they are made, with the reason. A future reader must be able to see why, not only what.
- The README documentation index links every document. A document that is not linked does not exist.
- Public repository caution: if the repo stays public, public docs stay descriptive, covering product, architecture, design, and the user guide. Internal runbooks, environment details, deployment steps, and credentials handling stay out of the public repo and live in private notes. This is decided with the repo visibility decision in section 17.
- Privacy and Terms are drafts until reviewed by a lawyer before charging customers.

### 19.4 Definition of done

A change is done only when all of these are true:

- Code works on a real phone and on desktop, verified in the running app.
- Tests pass and evidence is recorded in TESTING.md.
- PRD, FEATURES, USER-GUIDE, and CHANGELOG are updated in the same commit.
- Screenshots are refreshed if any screen changed.
- DECISIONS.md records any decision the change made or reversed.
- No em dashes, no nickname, English only, verified by scan before delivery.

---

MezTap, table se kitchen tak, aik tap mein.
