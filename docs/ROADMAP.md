# MezTap Roadmap

| Field | Value |
| --- | --- |
| Document | Roadmap |
| Version | 1.2 |
| Status | Phase 1 product built in `app/` 22 December 2026, not yet pilot tested. Validation runs alongside on the real app |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [PRD](PRD.md), [Decisions](DECISIONS.md), [Validation](VALIDATION.md), [Features](FEATURES.md), [Marketing](MARKETING.md), [README](../README.md) |

## Contents

1. Purpose
2. Phase 0, validation and preparation
3. Phase 1, the counter core
4. Phase 2, the profit layer
5. Phase 3, the growth layer
6. Gates and kill criteria
7. Pricing by phase
8. Risks and honest limits
9. Change log

## 1. Purpose

This roadmap sequences MezTap from name checks to a paid product. Dates are relative weeks because the start depends on validation evidence, not on a calendar promise. The [Blueprint](BLUEPRINT.md) holds the product truth. This document holds the order of work and the gates between phases.

Direction changed on 22 December 2026: the final Phase 1 product was built in `app/` first and validation runs alongside it on the real app, see Decisions D-18 to D-20. Gates and kill criteria still govern charging, scaling, and public launch claims. A built app is not validated demand.

## 2. Phase 0, validation and preparation

Phase 0 preparation ran without spending money or contacting customers at scale. On 22 December 2026 the Phase 1 product was built in `app/` under Decisions D-18, so the remaining Phase 0 evidence steps now run on the real app, using demo outlet mode where suitable. The prototype is design reference only, with no deployment or testing effort on it.

| Step | Work | Output | Gate |
| --- | --- | --- | --- |
| 0.1 | Name clearance checks: domains, Google Play, social handles, Pakistan trademark route | Evidence recorded in the Brand Guide watchlist | No spending on the name until checks pass |
| 0.2 | Documentation set: PRD, Decisions, Roadmap, Design, Validation | Docs linked from README | Docs consistent with the Blueprint |
| 0.3 | 10 owner conversations in Karachi | Interview notes with exact owner words | Owners confirm the problem in their own words |
| 0.4 | Menu photo test on 10 real menu cards | Extraction scoring sheets | At least 90 percent of items and prices correct before owner confirmation |
| 0.5 | Waiter timing test on the real Phase 1 app in `app/`, demo outlet mode for practice, real outlet menu for timed evidence where available. Prototype at `prototype/index.html` is design reference only | Waiter timing test results | Order sent in under 30 seconds by a real waiter |
| 0.6 | Pilot outlet selection | 3 outlets with warm introductions | Owners agree to free pilot terms and rush observation |

Interview, extraction, and timing protocols are in [Validation](VALIDATION.md).

Validation gate: steps 0.3, 0.4, and 0.5 pass, and at least 3 pilot outlets are willing. If a gate fails, fix the cause or stop. Do not charge, scale, or claim launch readiness around a failed gate.

## 3. Phase 1, the counter core

Phase 1 build completed 22 December 2026. Remaining weeks are relative to validation and pilot evidence.

| Weeks | Milestone |
| --- | --- |
| 1 to 2 | Owner conversations, menu extraction test, and waiter timing on the real app in `app/`, demo outlet mode where suitable |
| 3 to 6 | Phase 1 build: setup wizard, counter POS, tables, kitchen screen and KOT, waiter phone, owner dashboard, day closing and Hisaab, offline sync. Built 22 December 2026, not yet pilot tested |
| 7 to 8 | Pilot in 3 outlets, fix rush-hour problems only |
| 9 to 10 | Printing hardening, audit and reports polish, first paying outlets |

Phase 1 scope is fixed in the [PRD](PRD.md): 7 screens, dine-in, takeaway, delivery, phone and WhatsApp orders, deals, variants, modifiers, hold and recall, PIN-gated discounts, service charge, automatic tax by city and payment method, cash, card, JazzCash, Easypaisa, split and partial payments, udhaar, bill print, WhatsApp receipt, void with reason, table move, merge, split bill, station KOT and kitchen screen, waiter order and bill request, live owner sales, expected cash, discounts and voids audit, expenses, and day closing.

Pilot terms: free during the pilot, in exchange for daily feedback and permission to observe one rush hour per week.

Phase 1 exit gate, measured in a real rush:

- Setup from a menu photo in under 10 minutes
- Dine-in order in under 30 seconds
- Order to kitchen screen or KOT in under 5 seconds
- Day closing in under 2 minutes
- New staff training in under 15 minutes
- Owner opens the dashboard unprompted
- At least the pilot owners agree the Counter price of Rs 999 per month is worth paying

First 10 paying outlets come from walk-in demos using the outlet own menu on the real app, set up live in front of the owner in about 10 minutes. The demo is the setup. Pitch and marketing run through product videos from real app captures under Decisions D-19 and [Marketing](MARKETING.md), produced after build verification. Referral offer: one free month for a referral that pays.

## 4. Phase 2, the profit layer

Relative weeks 11 to 16, after Phase 1 is earning.

- Recipes with ingredient quantities and suggested templates for common cafe and fast food items
- Inventory: stock in, stock out by sale, low stock alerts, wastage with reason, expiry dates
- Supplier purchases with paid amount and udhaar balance per supplier
- Dish profit report: selling price minus ingredient cost per dish
- Staff attendance by PIN, wages, advances, staff meals
- Customer list from delivery and udhaar, order history, WhatsApp bill and khata reminder
- QR menu for tables, view only
- Local relay evaluation for guaranteed kitchen delivery during an internet cut

Phase 2 exit gate: pilot Profit outlets can name their most and least profitable dishes from MezTap data, and stock counts stay believable for a full month without manual correction becoming the norm.

## 5. Phase 3, the growth layer

Built by customer demand, not by feature envy.

- QR table ordering and own online ordering page, commission free
- WhatsApp ordering flow
- Foodpanda and similar platform orders into the same kitchen queue, subject to partner API access, with manual entry mode until access is granted
- Delivery riders: assign, cash collected, rider balance at day end
- Loyalty points and simple offers
- Reservations and waiting list
- Multi-branch: one owner login, branch comparison, central menu with branch prices
- Tax authority integration: SRB, PRA, FBR, or KPRA e-invoicing with invoice number and QR code, once certification requirements are confirmed from the authority
- AI owner assistant answering only from the outlet own data

Phase 3 entry gate: Phase 2 retention is proven and paying outlets ask for these by name. Tax integration starts only after certification requirements are confirmed, never from competitor claims.

## 6. Gates and kill criteria

Checked on evidence from the real app and real outlets, before charging or scaling:

| Kill signal | Test | If it fails |
| --- | --- | --- |
| Owners will not pay monthly at any price that covers support | 10 owner conversations, Rs 999 reaction | Reprice, resegment, or stop |
| Staff refuse phones and insist on paper | Waiter timing test on the real app, pilot observation | Redesign the flow with staff, or stop |
| Menu extraction is too inaccurate on real, messy menu cards | 10 card extraction test, 90 percent target | Improve extraction or template fallback, retest before building setup around it |
| Printer problems create more support load than one person can carry | Pilot printing observation | Kitchen screen first positioning, narrower printer support list |

A failed gate is information, not a delay to hide. The decision and its reason go into [Decisions](DECISIONS.md).

## 7. Pricing by phase

| Plan | Price | Includes | Phase |
| --- | --- | --- | --- |
| Trial | Free, 14 days, no card | Full Phase 1, own menu, own data | 1 |
| Counter | Rs 999 per month | Phase 1 complete, 1 outlet, unlimited staff PINs, unlimited orders | 1 |
| Profit | Rs 2,499 per month | Counter plus Phase 2 inventory, recipes, suppliers, staff wages, QR menu | 2 |
| Growth | To be priced at Phase 3 | Online ordering, delivery, loyalty, multi-branch, tax integration | 3 |

No setup fee at any phase. Payment by JazzCash, Easypaisa, or bank transfer. Annual plan at 10 months price once retention is proven. Pricing is a hypothesis until owners react in validation.

## 8. Risks and honest limits

- Support load: small outlets call during rush hour. Simplicity is the support strategy, and support hours are stated plainly.
- Trust: owners hand over real sales data. Export, backup, and clear privacy terms are features, not paperwork.
- Free tier limits: pilot infrastructure can pause under quota. Paying outlets need paid infrastructure funded by subscriptions, budgeted before public launch.
- Name clearance: close names exist. No clearance is claimed until domain, handle, and trademark checks pass.
- Platform access: Foodpanda partner API access is not guaranteed. Manual entry must be good enough on its own.
- Legal: Privacy and Terms stay drafts until lawyer review before charging customers. Repository visibility and licence are decided before scaling.

## 9. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | First roadmap: Phase 0 validation, Phase 1 counter core, Phase 2 profit layer, Phase 3 growth layer, gates, kill criteria, pricing by phase |
| 1.1 | 22 December 2026 | Phase 0 step 0.5 prototype marked built at `prototype/index.html`. Waiter timing validation remains pending, no gate claimed passed |
| 1.2 | 22 December 2026 | Phase 1 product built in `app/`, validation runs alongside on the real app with demo outlet mode where suitable, prototype design reference only, product video marketing added. Gates and kill criteria unchanged, no gate claimed passed |

