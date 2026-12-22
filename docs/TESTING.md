# MezTap Testing

| Field | Value |
| --- | --- |
| Document | Testing checklist, results, and known limits |
| Version | 1.1 |
| Status | End-to-end pass completed 23 December 2026 |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [PRD](PRD.md), [Features](FEATURES.md), [Validation](VALIDATION.md), [Changelog](CHANGELOG.md), [README](../README.md) |

## Contents

1. How testing works
2. Automated suite
3. End-to-end checklist, 22 to 23 December 2026
4. Issues found and fixed
5. Deferred items with reasons
6. Known limits, unverifiable locally
7. Change log

## 1. How testing works

Every release runs the automated suite, typecheck, lint, and production build, then a manual end-to-end pass on the real app: setup, sign-in, order, kitchen, bill, payment, hisaab, day closing. Issues found are fixed in code, covered by a regression test where the logic is testable, and retested before the fix is called done. Demo outlet data is never reported as pilot evidence.

Commands, from `app/`:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## 2. Automated suite

72 tests in 5 files, all passing on 23 December 2026:

| File | Tests | Covers |
| --- | --- | --- |
| `app/src/tests/billing.test.ts` | 8 | Bill totals, discount, split, tax |
| `app/src/tests/outbox.test.ts` | 5 | Outbox queue, hisaab basics |
| `app/src/tests/core.test.ts` | 29 | Money and paisa display, tax by city and method, blended tax, discount PIN boundary, split sums, closing variance, expected cash, bill snapshot hisaab, extraction parsing, export CSV and JSON, WhatsApp phone normalisation, receipt wrapping |
| `app/src/tests/store.test.ts` | 19 | Synchronous sequential updates, update plus audit, setup sequence persistence, local date boundary, state migration, outbox dedupe and prune, local-mode pending retention, PIN limiter persistence, demo modifier scoping |
| `app/src/tests/flow.test.ts` | 11 | Order to kitchen to bill to pay, kitchen rounds, digital tax with hisaab agreement, setup to sign-in PIN, price edit versions, day close lock and reopen, day-closed trading lock, split sibling remaining balance |

Typecheck is clean. Lint reports 0 errors and 11 fast-refresh export warnings. Production build passes.

## 3. End-to-end checklist, 22 to 23 December 2026

Live testing at [meztap.vercel.app](https://meztap.vercel.app) plus local audit of every screen and core module.

| Area | Result |
| --- | --- |
| Setup wizard to sign-in | Fixed. Staff saved in setup now persist and the correct PIN signs in |
| Add item to order, all roles and order types | Fixed. Item stays in the current order with correct total |
| Item without variants or modifiers, for example Doodh Patti Chai | Fixed. Card opens the options dialog with quantity selector |
| Kitchen rounds, held and paid-not-served orders | Fixed. Per-round cards, elapsed from send time |
| Bill tax by payment method, full digital payment | Fixed. Digital rate applies with empty amount |
| Split, partial, overpayment, tendered validation | Fixed. Capped and validated, split blocked when unsafe |
| Udhaar and khata repayment | Fixed. Repayment recorded and outstanding reduced |
| Menu price edit | Fixed. Display price, item version, and menu version move together |
| Day closing lock and reopen | Fixed. Banner, locked actions, reopen with reason and PIN |
| Trading after day closing, live retest | Fixed. Creating orders, adding lines, quantity, discount, hold, bill request, Send to Kitchen, split, void, and payments are blocked with a clear Roman Urdu and English message while today is closed. Hisaab viewing and reopen with reason and owner PIN still work |
| Split bill settled toast, live retest | Fixed. Settling one split bill by udhaar while a sibling bill is unpaid now reports the remaining amount and that the table is still occupied, instead of saying the table is free |
| Reserved table ordering | Fixed. Blocked with a clear message |
| Role restrictions | Fixed. Navigation, keyboard, and screens enforce the role matrix |
| Demo outlet safety | Fixed. Real outlet data cannot be wiped without warning and owner PIN |
| Offline persistence and state migration | Fixed. Corrupt or older state migrates, save failures surface a banner |
| PWA shell and icons | Fixed. Service worker shell no longer references missing PNG icons |
| Roman Urdu default and English toggle | Pass, with wording fixes applied |

Local smoke test of the built app: index, manifest, service worker, and icons all return 200. Live HTML, JS, and CSS were byte-identical to the local build before this fix round. Live PNG icons returned 404, which is why the shell and manifest now reference only the SVG icon that is actually deployed.

## 4. Issues found and fixed

Root cause of the three critical live failures was one bug: the store kept its current-state reference synced through a React effect, so two updates in the same tick both cloned stale state and the second overwrote the first. Add-to-order created the order then lost the line. Setup saved staff then the step advance overwrote them. Menu price edit saved then the audit entry overwrote the price. The store now advances state synchronously, every update-plus-audit pair commits as one update, and regression tests cover all three sequences.

Other fixes in this round: digital tax on full payment, bill snapshot so history does not change when settings change, local Pakistan day boundary instead of UTC, expected cash counting only cash expenses, discount PIN recheck at billing, payment caps, kitchen per-round status, sent-line locking, setup validation, menu and settings validation, PIN limiter persistence and sharing, session restore without PIN removed, sync triggering after edits with local backlog retained, extraction parsing for thousands separators and decimal prices, export formula-injection protection, WhatsApp phone normalisation, ESC/POS line wrapping, and documentation consistency for the live URL and Roman Urdu default.

## 5. Deferred items with reasons

| Item | Reason |
| --- | --- |
| Setup draft persistence across reload | Outlet and step persist. Menu rows and staff PIN drafts are not persisted, because storing half-typed PINs on the device is a security trade-off that needs an explicit decision |
| Split bill with discount or part-payment | Blocked by design with a clear message. Proportional discount split needs its own design and tests |
| Waiter takeaway bill request queue | No counter queue entity exists yet. The waiter sees a message, the counter sees the order in open orders |
| Receipt and KOT language | Printed text stays short English cafe-standard lines in both app languages, matching thermal printer codepages |
| Phone number and role names in Roman Urdu mode | Kept as cafe-standard words staff already use. Malik is translated, Manager, Counter, Waiter, and Kitchen are not |
| Bundle code splitting | Production JS is about 604 kB, 170 kB gzip, with a build warning. Lazy screen loading is a performance task for the pilot hardening pass |

## 6. Known limits, unverifiable locally

- Real phone rendering and touch behaviour at phone size.
- Real Bluetooth, USB, or LAN thermal printer output at 58mm and 80mm.
- Supabase schema application, table grants for the authenticated role, and multi-device sync. The migration is structurally checked only: 15 tables, RLS on all 15, 43 policies, no duplicate names. It is not idempotent and must not be re-run expecting a clean second pass.
- Menu photo extraction accuracy. No AI provider is configured, so only the interface and manual parsing are tested.
- Pilot targets: setup under 10 minutes, order under 30 seconds, day closing under 2 minutes. These need a real outlet, see [Validation](VALIDATION.md).

## 7. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 23 December 2026 | Testing document created with the first end-to-end pass, 67 automated tests, issues, fixes, deferred items, and known limits |
| 1.1 | 23 December 2026 | Live retest fixes: day-closed trading lock and split settled message, suite at 72 tests |
