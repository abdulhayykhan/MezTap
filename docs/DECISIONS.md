# MezTap Decision Log

| Field | Value |
| --- | --- |
| Document | Decision Log |
| Version | 1.2 |
| Status | Living document, started 22 December 2026 |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [Brand Guide](BRAND.md), [PRD](PRD.md), [Roadmap](ROADMAP.md), [Validation](VALIDATION.md), [README](../README.md) |

## Contents

1. Purpose and rules
2. Decisions locked
3. Open decisions
4. Change log

## 1. Purpose and rules

Every product, brand, technical, and business decision is recorded here when it is made, with the reason and the alternatives rejected. A future reader must be able to see why, not only what.

Rules:

- A decision entry is never deleted. If a decision is reversed, a new entry records the reversal and links back.
- Open decisions stay in section 3 until decided, then move to section 2 with a date.
- Documentation updates ship in the same commit as the change they describe, per the Blueprint documentation standard, section 19.

## 2. Decisions locked

### D-01: Product name is MezTap

- Date: 22 December 2026
- Decision: The product is named MezTap, capital M, capital T, one word. Tagline: Table se kitchen tak, aik tap mein.
- Reason: Mez means table and Tap means one tap on the phone. The name says the product: table order, mobile first. It is short, easy to say, and easy to spell for cafe owners and staff.
- Alternatives rejected: TazaTap, Mehfil, Dawat, CounterKaro, EkTap. None tied table and tap together. Parchii, Raseed, AsanPOS, Munshi, and Bawarchi were rejected because they are already used in this market.
- Risk recorded: Close names exist, MezbanPOS and Mezbaan in Pakistan, MezaTap next to POS products, and MiseTap in India. See the Brand Guide name clearance watchlist, section 10. The name is kept with differentiation rules: always the full name, tagline in first contact, no host or mezban imagery. Domain, Play Store, handle, and trademark checks must pass before any money is spent on the name. If they fail, rename before customers exist.

### D-02: First segment is small cafes and fast food outlets

- Date: 22 December 2026
- Decision: The first customer is a small cafe or fast food outlet in Karachi: 1 branch, 5 to 20 tables, 3 to 10 staff, dine-in plus takeaway with some phone or WhatsApp delivery.
- Reason: This segment feels the rush hour order problem daily, has staff with Android phones, and is underserved by POS products built for counter computers and technicians.
- Alternatives rejected: All local shops at once, which spreads the product too thin. Roadside dhabas that will not pay monthly. Large chains locked into another system.

### D-03: Mobile first, desktop expanded

- Date: 22 December 2026
- Decision: Every role uses a phone. Bottom navigation has 4 tabs: Orders, Tables, Menu, Hisaab. Desktop, laptop, and tablet run the same PWA expanded into menu grid, table map, and bill panel. No feature is desktop-only.
- Reason: Staff already carry phones. A counter computer is cost, space, and a single point of failure in load-shedding.
- Alternatives rejected: Desktop-first POS with a mobile companion app. Native apps per platform, which slow updates and add Play Store friction for the pilot.

### D-04: One-time setup from a menu photo is the headline feature

- Date: 22 December 2026
- Decision: Setup is a guided wizard on the owner phone. Menu card photo, AI extraction of categories, items, and prices, owner confirmation of every row, tables, stations, staff PINs, payments, optional printer, guided test order. Target under 10 minutes, no technician, no setup fee.
- Reason: Competitors charge setup and menu entry separately and need a visit. Self-setup in 10 minutes is the clearest wedge and the demo is the setup itself.
- Alternatives rejected: Vendor menu entry. Manual typing of the full menu as the only path, kept only as template fallback.

### D-05: Success numbers fixed before building

- Date: 22 December 2026
- Decision: Setup under 10 minutes, dine-in order under 30 seconds, order to kitchen under 5 seconds, day closing under 2 minutes, new staff training under 15 minutes.
- Reason: If these numbers are met in a real rush, the product sells. Fixing them before building keeps scope honest.
- Alternatives rejected: Feature-count goals. Launching on feature parity with competitors.

### D-06: Phase 1 scope is the counter core only

- Date: 22 December 2026
- Decision: Phase 1 is 7 screens: setup wizard, counter POS, tables, kitchen screen and KOT, waiter phone, owner dashboard, day closing and Hisaab. Inventory, recipes, supplier purchases, Foodpanda integration, loyalty, reservations, multi-branch, accounting, and tax authority e-invoicing are explicitly not Phase 1.
- Reason: The counter core earns money and proves the speed promise. The data model must allow later phases without a rewrite.
- Alternatives rejected: Building inventory or online ordering first. Copying competitor feature lists.

### D-07: Offline first with honest limits

- Date: 22 December 2026
- Decision: Device-first writes with an IndexedDB outbox, client-generated UUIDs, append-only orders and payments with corrections as linked entries, versioned menu changes, bills storing charged prices, table state derived from open orders.
- Reason: Load-shedding and weak internet are normal. Billing must never stop and a retry must never duplicate a bill.
- Honest limit: Phase 1 guarantees each device keeps billing offline and merges on reconnect. Guaranteed kitchen delivery during a full internet cut through a local relay is a Phase 2 evaluation, not a Phase 1 promise.
- Alternatives rejected: Online-only billing. Last-write-wins edits on bills, which destroy the audit trail.

### D-08: Technical stack

- Date: 22 December 2026
- Decision: React, TypeScript, Vite, Tailwind, installable PWA. IndexedDB local data and outbox. Supabase Postgres, Auth, Realtime, and Row Level Security. Vercel hosting for the pilot. Vision AI menu extraction with human confirmation of every row.
- Reason: One codebase for phone, tablet, and desktop. Tenant isolation enforced in the database. No card requirement during the pilot.
- Honest constraint: Free tiers can pause under quota. Acceptable for a pilot, unacceptable for paying customers at scale. Paid infrastructure is budgeted from subscription revenue before public launch.
- Alternatives rejected: Separate native apps. A custom backend before validation, which spends weeks before learning whether owners pay.

### D-09: Money and tenant rules

- Date: 22 December 2026
- Decision: Money is stored in paisa as integers, never floating point. Every business table carries outlet_id. Row Level Security isolates tenants. Staff PINs are hashed and rate limited. Daily backup and owner data export.
- Reason: Cash accuracy and owner trust are the product. A rounding error or a cross-outlet data leak ends the business.
- Alternatives rejected: Floating point money. Application-level tenant filtering only.

### D-10: Pricing proposal

- Date: 22 December 2026
- Decision: 14 day free trial with no card. Counter at Rs 999 per month for Phase 1, 1 outlet, unlimited staff PINs and orders. Profit at Rs 2,499 per month including Phase 2. Growth priced at Phase 3. No setup fee. Payment by JazzCash, Easypaisa, or bank transfer.
- Reason: Checked competitor prices in December 2026 run from about Rs 1,000 to Rs 6,000 per month, with close-name competitors at Rs 4,000 to 5,000 per month and setup charged separately by several. Rs 999 with no setup fee is a clear wedge, with the sales line: roz aik chai ki qeemat mein poora system.
- Status note: This is a hypothesis until 10 owners react to it in validation. It is not validated pricing.
- Alternatives rejected: One-time licence pricing. Setup or menu entry fees. Card-only payment, because the customer often does not have a card.

### D-11: Tax is configurable, never hard-coded

- Date: 22 December 2026
- Decision: Tax is calculated by city and payment method from per-outlet configuration. As checked in December 2026, Sindh charges 8 percent on digital payments and 15 percent on cash, Punjab 8 percent on digital and 16 percent on cash. Rates are re-verified with SRB and PRA sources at launch. Tax-exempt outlets can set tax to zero. Service charge is separate.
- Reason: Rates differ by province and payment method and can change. A hard-coded rate becomes a wrong bill.
- Alternatives rejected: One national rate. Forcing tax on non-registered outlets.

### D-12: Validation before building

- Date: 22 December 2026
- Decision: No large build before owner evidence. Sequence: 10 owner conversations, 10 menu card extraction tests with at least 90 percent items and prices correct before confirmation, waiter prototype timing test, 3 outlet pilot, then first 10 paying outlets by walk-in demo. Kill criteria are checked early, see the Roadmap.
- Reason: The risks are willingness to pay, staff phone refusal, extraction accuracy, and printer support load. Each is cheaper to test than to build around.
- Alternatives rejected: Building Phase 1 first and selling after.

### D-13: Documentation standard

- Date: 22 December 2026
- Decision: Proper documentation of everything. Full docs set, per-feature template, docs updated in the same commit, a feature is not done until documented. English only, no em dashes, no nickname, author name linked to https://abdulhayykhan.dev. Industrial professional format with document control, contents, numbered sections, tables, related documents, and change log. Exact verified values only. Real screenshots only, mockups labelled.
- Reason: Documentation is part of the product quality bar and the public proof of work.
- Public repo caution: While the repo is public, public docs stay descriptive. Internal runbooks, environment details, deployment steps, and credentials handling stay out of the public repo.
- Alternatives rejected: Documenting after launch. Internal setup instructions in a public repository.

### D-14: Brand identity

- Date: 22 December 2026
- Decision: Brand idea is the calm counter in a busy cafe. Personality in order: Asaan, Bharosa, Tez, Apna. Logo is a cafe table with an amber tap target, a solid dot inside a broken ring, never a WiFi or sound symbol. Colours: Deep Green #073F30, Mez Green #0B6B4F, Tap Amber #F2A81D, Cream #FFF7EA, Ink #12211B, Muted #5C6B64, Chili #D64524 for late and danger only.
- Reason: Green carries trust and money, amber carries the tap and ready signal, cream keeps screens warm. Offline billing is a core promise, so the mark must not imply internet.
- Alternatives rejected: Amber arc over the dot, which read as WiFi. Side ripple arcs, which read as a signal symbol. Two-colour wordmark, replaced by mono Deep Green for calm.

### D-15: Wordmark font is Plus Jakarta Sans

- Date: 22 December 2026
- Decision: Wordmark and headings in Plus Jakarta Sans ExtraBold and Bold, with a small Tap Amber dot after MezTap. Inter stays for UI text, bills, and prices. Noto Nastaliq Urdu only where Urdu script appears.
- Reason: The font must be simple, good looking, kinda unique, and modern. Plus Jakarta Sans is warm like a cafe, easy to read, and not yet on every app. Inter is clearest at small sizes for money and timers.
- Alternatives rejected: Manrope, clean but common. Sora, too tech. Bricolage Grotesque, most unique but possibly too stylish for cafe owners. Outfit, too geometric. Inter for the wordmark, which reads as a generic SaaS.
- Follow-up: Convert the wordmark to outlines before public launch so it never depends on viewer fonts.

### D-16: Autonomous Phase 0, finals first

- Date: 22 December 2026
- Decision: Phase 0 clearance checks, documentation, and validation preparation run autonomously in the background. Only important decisions are escalated. No spending money, no contacting anyone, no public claims, and no app build in Phase 0. The owner finals from 28 December 2026 remain the priority.
- Reason: Preparation is cheap and reversible. Spending, outreach, and building are not.
- Alternatives rejected: Pausing everything until after finals, which wastes the gap. Starting the build before validation.

### D-17: Free deployment on Vercel Hobby until charging

- Date: 22 December 2026
- Decision: Deployment stays free for now. The validation prototype and the free pilot run on Vercel Hobby. The frontend stays a portable static PWA with a Supabase backend, so the host can change without a rewrite. Before charging customers, re-evaluate Vercel Pro versus Cloudflare Pages, because Vercel Hobby terms are personal and non-commercial only.
- Reason: Zero hosting cost while MezTap has no revenue, with no lock-in. A static frontend plus Supabase keeps the move to another host a configuration change, not a rebuild.
- Alternatives rejected: Paying for hosting before validation. Building on host-specific features that would make leaving expensive. Treating a free personal tier as dependable commercial infrastructure.
- Follow-up: Record the host decision again before the first paying outlet, with current plan terms and prices verified at that time. Domain purchase stays deferred under OD-01.

### D-18: Build the final Phase 1 product now, validation alongside

- Date: 22 December 2026
- Decision: [Abdul Hayy Khan](https://abdulhayykhan.dev) directed MezTap straight to the final Phase 1 product build in `app/` on 22 December 2026. Validation runs alongside the build on the real app, using demo outlet mode where suitable. Owner conversations, waiter timing, owner demo, menu extraction test, and pilot gates and kill criteria stay in force.
- Reason: The product itself is the strongest demo and test surface. Setup from the outlet own menu, a rush order, billing, and hisaab can be shown and timed on the real screens instead of a throwaway surface. Building now also produces real captures for pitch videos under D-19.
- Relation to earlier decisions: This reverses the sequencing in D-12, validation before building, and the no app build part of D-16. It does not reverse the evidence requirement. No charging, scaling, or public launch claim follows from the build alone. Pilot gates in the Roadmap and Validation plan still decide whether MezTap proceeds to paying outlets.
- Alternatives rejected: Waiting for all validation steps before any build. Building a larger scope than Phase 1. Treating a built app as validated demand.

### D-19: Pitch and marketing through product videos

- Date: 22 December 2026
- Decision: Pitch and marketing run through product videos made from real screen recordings of the real app, after the app build is verified, using demo outlet mode captures where suitable. The set is a 30 to 45 second vertical reel, a 60 to 90 second owner pitch video, a setup timelapse, an offline billing demo, and a day closing and hisaab demo. Scripts, shot lists, captions, WhatsApp templates, walk-in demo script, and honesty rules are in [Marketing](MARKETING.md).
- Reason: Cafe owners judge speed by seeing it. A real table to kitchen tap, a real setup confirmation list, and a real hisaab summary carry more trust than feature claims. WhatsApp is where owners already talk, so the owner pitch video is built to travel there.
- Honesty rules: Real recordings only, demo data labelled, no fake customers, no unbuilt feature claims, no competitor bashing by name. Tagline: Table se kitchen tak, aik tap mein. Pricing line Roz aik chai ki qeemat mein poora system only while Counter stays Rs 999 per month.
- Alternatives rejected: Stock footage or mockups presented as the product. Feature-list advertising before pilot evidence. Competitor comparison by name.

### D-20: Testing on the final MVP itself, prototype is design reference only

- Date: 22 December 2026
- Decision: All testing runs on the final Phase 1 MVP in `app/`. Waiter timing tasks, owner demo, menu extraction test, and pilot use the real app, with demo outlet mode where suitable. The clickable prototype in `prototype/` is design reference only. No deployment or testing effort goes to the prototype.
- Reason: Timing a prototype proves the prototype. Timing the real app proves the product owners and staff will actually use, including offline behaviour, billing, kitchen flow, and day closing. One test surface also keeps documentation, screenshots, and marketing captures honest and current.
- Alternatives rejected: Maintaining the prototype as a parallel test or demo surface. Reporting prototype timings as product evidence.


### D-21: Roman Urdu app text by default, English toggle

- Date: 22 December 2026
- Decision: App text is Roman Urdu by default, with an English toggle in Settings and on the sign-in and setup screens. The choice is stored on the device, so each phone can differ. Cafe-standard words stay English in both languages: Order, Table, Kitchen, Bill, Menu, Cash, Card, Discount, and Hisaab stays Hisaab. Examples: Kitchen mein bhejo, Bill banao, Table khaali hai, Aaj ki sale, Din band karo, Udhaar likho, Internet nahi hai, bill phir bhi banega. Printed receipts and KOTs stay as they are. Documentation stays English.
- Reason: Waiters and counter staff in small cafes read Roman Urdu faster than formal English, and speed in the rush is the product. Owners who prefer English switch once and the device remembers.
- This closes OD-03, which asked for an explicit yes before adding the toggle. The yes was given on 22 December 2026, with Roman Urdu as the default rather than an option.
- Alternatives rejected: English-only app copy. Urdu script as the default, which needs Nastaliq rendering care and is slower for staff who type and read Roman Urdu daily. It can be evaluated later if pilot staff ask for it.

## 3. Open decisions

| ID | Decision needed | Needed before | Notes |
| --- | --- | --- | --- |
| OD-01 | Buy a domain, and which one | Deferred by the owner on 22 December 2026 until after finals and year-end payments, January 2027 | meztap.com, getmeztap.com, and meztap.pk showed no registration record on 22 December 2026. Confirm registrar price and premium status at checkout before buying. No purchase without explicit approval |
| OD-02 | Repository visibility | Scaling or charging | Public for portfolio with a proprietary licence, or private while unlaunched. Lawyer review before charging |
| OD-03 | Roman Urdu in-app label toggle | Closed 22 December 2026 | Decided as D-21: Roman Urdu default with English toggle, stored per device |
| OD-04 | Pilot outlets | Pilot | 5 candidate cafes or fast food outlets with warm introductions |
| OD-05 | Printer priority | Pilot hardening | Bluetooth thermal first or LAN first, from pilot outlet hardware |
| OD-06 | Final pricing | First paying outlet | Rs 999 Counter is a hypothesis until 10 owners react |
| OD-07 | Trademark filing | Public launch | Proper Pakistan trademark search and filing route, with legal advice |
| OD-08 | Social handles | Public launch | Claim handles only after name checks pass |

## 4. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | Decision log seeded with D-01 to D-16 and open decisions OD-01 to OD-08 |
| 1.1 | 22 December 2026 | D-17 added: free deployment on Vercel Hobby for prototype and free pilot, portable static PWA with Supabase backend, re-evaluate Vercel Pro versus Cloudflare Pages before charging |
| 1.2 | 22 December 2026 | D-18 to D-20 added: final Phase 1 product build now with validation alongside, pitch and marketing through product videos, testing on the final MVP itself with prototype as design reference only |
| 1.3 | 22 December 2026 | D-21 added: Roman Urdu app text by default with English toggle, OD-03 closed |

