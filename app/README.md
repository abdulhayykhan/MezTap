# MezTap App

| Field | Value |
| --- | --- |
| Document | App |
| Version | 1.0 |
| Status | Phase 1 built 22 December 2026, not yet pilot tested |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](../docs/BLUEPRINT.md), [Features](../docs/FEATURES.md), [User Guide](../docs/USER-GUIDE.md), [Architecture](../docs/ARCHITECTURE.md), [Security](../docs/SECURITY.md), [README](../README.md) |

## Contents

1. What this is
2. Run locally
3. Test, typecheck, lint, build
4. Environment variables
5. Demo outlet mode
6. Product shape
7. Honest limits
8. Change log

## 1. What this is

This is the real MezTap Phase 1 product in `app/`: React, TypeScript, Vite, Tailwind, installable PWA, offline-first IndexedDB with outbox, sync adapter local-only now and Supabase-ready.

It includes setup wizard with menu photo extraction interface plus manual and bulk entry with owner confirmation of every row, counter POS, tables, kitchen KDS by station with KOT print 58mm and 80mm, waiter flow, billing and payments, receipt print and WhatsApp share, Web Bluetooth ESC/POS with browser print fallback, owner dashboard and Hisaab with expenses and day closing, menu management with versioned prices, staff and settings, data export JSON and CSV, and clearly labelled demo outlet mode with seed menu.

Bottom navigation: Orders, Tables, Menu, Hisaab. Desktop adds a side bill panel and keyboard shortcuts. The prototype in `../prototype/` is design reference only.

Author: [Abdul Hayy Khan](https://abdulhayykhan.dev)

## 2. Run locally

Requirements: Node.js and npm. From this `app/` folder:

```bash
npm install
npm run dev
```

Open the local URL Vite prints. Use a phone-size viewport or a real phone on the same network for mobile checks. Desktop layout expands with side bill panel.

Preview a production build locally:

```bash
npm run build
npm run preview
```

## 3. Test, typecheck, lint, build

```bash
npm run test
npm run typecheck
npm run lint
npm run build
```

- `test` runs Vitest once.
- `typecheck` runs TypeScript project checks with no emit.
- `lint` runs Oxlint.
- `build` runs TypeScript build then Vite production build.

Record test evidence per release in the testing documentation when it is written. A green build alone is not pilot evidence.

## 4. Environment variables

Copy `.env.example` to `.env.local` and fill values locally. Never commit real keys. Public repository caution applies: environment details and credentials handling stay out of public docs beyond variable names.

| Variable | Purpose | Required |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL for sync when backend is configured | No, local-only without it |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key for client sync, protected by Row Level Security | No, local-only without it |
| `VITE_OUTLET_ID` | Outlet identifier for sync scope where used | No, local-only without it |
| `VITE_EXTRACTION_ENDPOINT` | Menu photo extraction endpoint. Receives the image and returns JSON rows with category, name, priceRupees, confidence | No, manual and bulk entry without it |

Without Supabase variables, MezTap runs local-only on the device. Without an extraction endpoint, setup uses manual and bulk entry and never fakes extraction. Owner confirmation of every row is required in all paths.

## 5. Demo outlet mode

Demo outlet mode is a clearly labelled seed outlet with seed menu, tables, and staff for testing, training, and pitch videos.

- Demo screens carry a demo label. Demo bills are not real sales.
- Use demo mode for waiter timing practice, owner demos where seed data is suitable, screenshots, and marketing captures.
- Exit demo mode before entering a real outlet or taking a real bill.
- Marketing captures from demo mode must say demo in caption or voice. See [Marketing](../docs/MARKETING.md).

## 6. Product shape

| Area | Phase 1 behaviour |
| --- | --- |
| Setup | Outlet basics, menu photo extraction interface, manual and bulk entry, owner confirms every row, tables, stations, staff PINs, payments, optional printer, guided test order |
| Counter POS | Dine-in, takeaway, delivery, phone or WhatsApp, variants, modifiers, deals, hold and recall, discount with manager PIN above limit, void with reason |
| Tables | Free, occupied, bill requested, reserved, elapsed time, move, merge, split bill |
| Kitchen | KDS by station, preparing and ready, late highlight, KOT 58mm and 80mm |
| Waiter | Table, item, send, request bill, no reports or price editing |
| Billing | Service charge, tax by city and payment method, cash, card, JazzCash, Easypaisa, split, partial, udhaar, receipt print and WhatsApp share |
| Owner | Dashboard, Hisaab, expenses, day closing, discounts and voids audit |
| Data | IndexedDB first, outbox sync, JSON and CSV export, versioned menu prices, money in paisa integers |

Detail per feature is in [Features](../docs/FEATURES.md). Step-by-step use is in the [User Guide](../docs/USER-GUIDE.md). System design is in [Architecture](../docs/ARCHITECTURE.md). Roles, PINs, tenant isolation, audit, backup and export are in [Security](../docs/SECURITY.md).

## 7. Honest limits

- Built, not yet pilot tested in a real rush. Timing targets are targets until validation and pilot measure them.
- Sync adapter is local-only now and Supabase-ready. Multi-device live sync, realtime kitchen delivery across devices, and owner dashboard from anywhere need Supabase configured and verified.
- Menu extraction needs `VITE_EXTRACTION_ENDPOINT`. Accuracy target is at least 90 percent of items and prices correct before owner confirmation on 10 real menu cards. That test runs on the real app.
- Offline guarantee: each device keeps billing offline and merges on reconnect. Guaranteed kitchen delivery during a full internet cut through a local relay is Phase 2 evaluation.
- Web Bluetooth printing depends on browser and printer support. Browser print, WhatsApp receipt, and kitchen screen are fallbacks. Print failure never blocks billing.
- Free tier infrastructure can pause under quota. No outlet is charged until the service is dependable and pilot gates pass.
- Not Phase 1: inventory, recipes, supplier purchases, Foodpanda integration, loyalty, reservations, multi-branch, accounting, tax authority e-invoicing.

## 8. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | App README for Phase 1 build: run, test, typecheck, lint, build, environment variables, demo mode, honest limits |
