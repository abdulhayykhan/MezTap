# MezTap

![MezTap](assets/brand/meztap-logo-horizontal.svg)

**Table se kitchen tak, aik tap mein.**

MezTap is a mobile-first POS and restaurant operating system for small cafes and fast food outlets in Pakistan. It is set up once in about 10 minutes from a photo of the menu, then run every day from the phones the staff already have. The same app expands on tablet, desktop, and laptop.

## Status

Phase 1 product built in [`app/`](app/README.md) on 22 December 2026 and live at [meztap.vercel.app](https://meztap.vercel.app), not yet pilot tested. The real app is React, TypeScript, Vite, Tailwind, installable PWA, offline-first with IndexedDB and outbox, sync adapter local-only now and Supabase-ready. It covers setup wizard with menu photo extraction interface plus manual and bulk entry with owner confirmation of every row, counter POS, tables, kitchen KDS by station with KOT print, waiter flow, billing and payments including JazzCash, Easypaisa, split, partial, and udhaar, receipt print and WhatsApp share, owner dashboard and Hisaab with day closing, menu management with versioned prices, staff and settings, data export, and clearly labelled demo outlet mode with seed menu for testing and pitch videos.

Validation now runs alongside the build on the real app: owner conversations, waiter timing, owner demo, menu extraction test, and pilot use `app/` and demo outlet mode where suitable. Gates and kill criteria stay in force. No outlet is charged until pilot gates pass and the service is dependable. Name clearance checks are recorded in the Brand Guide, trademark search is pending, and no money has been spent on the name.

The first segment is small cafes and fast food outlets, with dine-in, takeaway, and delivery, table orders, kitchen KOT and screen, split bills, payments, day closing, and a live owner dashboard in Phase 1. Inventory and recipes, online ordering, loyalty, multi-branch, and tax authority integration follow in later phases.

## App

The Phase 1 product is in [`app/`](app/README.md). Run, test, typecheck, and build instructions, environment variables, demo mode explanation, and honest limits are in the app README.

## Documentation

Proper documentation is a product requirement. Every feature, screen, workflow, decision, and release is documented, and a feature is not done until its documentation is done in the same commit.

| Document | Status |
| --- | --- |
| [Blueprint](docs/BLUEPRINT.md) | Locked, 22 December 2026 |
| [Brand Guide](docs/BRAND.md) | Locked, 22 December 2026, name clearance evidence recorded |
| [PRD](docs/PRD.md) | Phase 1 scope locked, 22 December 2026 |
| [Architecture](docs/ARCHITECTURE.md) | Phase 1 system design, 22 December 2026 |
| [Design](docs/DESIGN.md) | Locked for Phase 1 build, 22 December 2026 |
| [Features](docs/FEATURES.md) | Phase 1 built, not yet pilot tested, 22 December 2026 |
| [User Guide](docs/USER-GUIDE.md) | Owner, counter, waiter, kitchen, 22 December 2026 |
| [Decisions](docs/DECISIONS.md) | Living log, started 22 December 2026 |
| [Roadmap](docs/ROADMAP.md) | Phase 1 built, validation alongside, 22 December 2026 |
| [Validation](docs/VALIDATION.md) | Runs on the real app in `app/`, 22 December 2026 |
| [Security](docs/SECURITY.md) | Roles, PINs, tenant isolation, audit, backup and export, 22 December 2026 |
| [Marketing](docs/MARKETING.md) | Positioning, video set, pitch scripts, honesty rules, 22 December 2026 |
| [Changelog](docs/CHANGELOG.md) | Phase 1 build entry, 22 December 2026 |
| Privacy | Planned, lawyer review before charging |
| Terms | Planned, lawyer review before charging |
| [Testing](docs/TESTING.md) | End-to-end checklist and results, 22 December 2026 |
| Support | Planned |

## Prototype

The clickable prototype in `prototype/` is design reference only. It is not the real app, it receives no deployment or testing effort, and validation does not run on it. Waiter timing, owner demo, menu extraction test, and pilot run on the real app in `app/`, using demo outlet mode where suitable. See Decisions D-18 to D-20.

Deployment stays free for now: free pilot on Vercel Hobby at [meztap.vercel.app](https://meztap.vercel.app), portable static PWA frontend with Supabase backend, re-evaluated before charging customers. See Decisions D-17.

## Author

[Abdul Hayy Khan](https://abdulhayykhan.dev)
