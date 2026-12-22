# MezTap

![MezTap](assets/brand/meztap-logo-horizontal.svg)

**Table se kitchen tak, aik tap mein.**

MezTap is a mobile-first POS and restaurant operating system for small cafes and fast food outlets in Pakistan. It is set up once in about 10 minutes from a photo of the menu, then run every day from the phones the staff already have. The same app expands on tablet, desktop, and laptop.

## Status

Phase 0: validation and preparation. Blueprint and branding are locked, name clearance checks are recorded in the Brand Guide, the validation kit is ready, and a clickable mobile prototype is built for waiter timing tests and owner demos. Validation with real waiters and owners is not done yet, no app build has started, and no money has been spent on the name. The first segment is small cafes and fast food outlets, with dine-in, takeaway, and delivery, table orders, kitchen KOT and screen, split bills, payments, day closing, and a live owner dashboard in Phase 1. Inventory and recipes, online ordering, loyalty, multi-branch, and tax authority integration follow in later phases.

## Documentation

Proper documentation is a product requirement. Every feature, screen, workflow, decision, and release is documented, and a feature is not done until its documentation is done in the same commit.

| Document | Status |
| --- | --- |
| [Blueprint](docs/BLUEPRINT.md) | Locked, 22 December 2026 |
| [Brand Guide](docs/BRAND.md) | Locked, 22 December 2026, name clearance evidence recorded |
| [PRD](docs/PRD.md) | Phase 1 scope locked for validation, 22 December 2026 |
| [Design](docs/DESIGN.md) | Locked for Phase 1 build, 22 December 2026 |
| [Decisions](docs/DECISIONS.md) | Living log, started 22 December 2026 |
| [Roadmap](docs/ROADMAP.md) | Phase 0 in progress, 22 December 2026 |
| [Validation](docs/VALIDATION.md) | Ready for Phase 0, 22 December 2026 |
| Architecture | Planned |
| User Guide | Planned |
| Features | Planned |
| Security | Planned |
| Privacy | Planned |
| Terms | Planned |
| Changelog | Planned |
| Testing | Planned |
| Support | Planned |

## Prototype

A clickable mobile prototype for validation only is at [prototype/index.html](prototype/index.html), with its guide at [prototype/README.md](prototype/README.md). It runs the Orders, Tables, Kitchen, Bill, Menu, Setup demo, and Hisaab screens on seeded demo data in one static file, with no backend and no saving. It exists to run the waiter timing test and owner demos in the Validation plan. It is not the real app, and building it does not mean validation has passed.

Deployment stays free for now: prototype and free pilot on Vercel Hobby, portable static PWA frontend with Supabase backend, re-evaluated before charging customers. See Decisions D-17.

## Author

[Abdul Hayy Khan](https://abdulhayykhan.dev)
