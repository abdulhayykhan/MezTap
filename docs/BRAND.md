# MezTap Brand Guide

| Field | Value |
| --- | --- |
| Document | Brand Guide |
| Version | 1.1 |
| Status | Locked for pilot, 22 December 2026. Name clearance checks recorded 22 December 2026, trademark search pending |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [README](../README.md) |

## Contents

1. Brand idea
2. Name and tagline
3. Logo
4. Colour
5. Typography
6. Voice and language
7. Brand in the product
8. Brand applications
9. Misuse
10. Name clearance watchlist
11. Asset register
12. Change log

## 1. Brand idea

MezTap is the calm counter in a busy cafe. Rush hour is loud, orders are flying, and the owner is worried about cash. MezTap feels the opposite: warm, clear, fast, and in control.

Brand personality, in order:

1. **Asaan.** Simple enough for a new waiter on his first day.
2. **Bharosa.** The owner trusts it with his real sales and cash.
3. **Tez.** Three taps and the order is in the kitchen.
4. **Apna.** Made for Pakistani cafes, in their language and their reality: load-shedding, JazzCash, udhaar, chai rush.

What MezTap is not: corporate, complicated, foreign, or a discount gimmick. It never looks like accounting software and never talks like a bank.

## 2. Name and tagline

- The name is written **MezTap**, capital M, capital T, one word. Never Mez Tap, Meztap, MEZTAP, or Mez-Tap in product copy. Lowercase meztap is used only in domains, handles, and file names.
- Mez means table. Tap means one tap on the phone. The name says the product: table order, mobile first.
- Primary tagline: **Table se kitchen tak, aik tap mein.**
- English supporting line for formal material: **The mobile-first POS for cafes and fast food outlets in Pakistan.**
- Pricing line for sales material: **Roz aik chai ki qeemat mein poora system.** Use only while the Counter plan is Rs 999 per month.
- Never add POS to the logo lockup. MezTap is the brand. POS is a category word used in descriptive text only.

## 3. Logo

### 3.1 The mark

The mark is a cafe table seen from the front, with an amber tap point above it. The table is Mez. The tap point is Tap. The tap point is a solid amber dot inside a broken amber ring, like a touchscreen tap target. It must never read as a WiFi or sound symbol, because offline billing is a core MezTap promise. It must stay readable at 16 pixels as a favicon and at a glance on a waiter's phone home screen, so the ring is drawn thick in the final vector.

Assets:

- `assets/brand/meztap-mark.svg`, rounded square mark for general use.
- `assets/brand/meztap-app-icon.svg`, full-bleed square for app icon and PWA install icon.
- `assets/brand/meztap-logo-horizontal.svg`, mark plus wordmark for README, website header, and documents.

### 3.2 Wordmark

The whole wordmark in Deep Green, set in Plus Jakarta Sans ExtraBold with tight letter spacing, followed by a small Tap Amber dot. The dot is the tap point from the mark, repeated once, and it is the wordmark's one custom touch. One colour for the letters keeps it calm and premium. Plus Jakarta Sans was chosen on 22 December 2026 over Manrope, Sora, Bricolage Grotesque, and Outfit because it is simple to read, warm like a cafe, modern, and not yet on every app. Before public launch the wordmark is converted to outlines so it never depends on a viewer's fonts.

### 3.3 Clear space and minimum size

- Clear space around the logo equals the height of the amber tap dot on all sides.
- Minimum sizes: mark 16 px, horizontal logo 96 px wide on screen, 24 mm in print.
- Below minimum size, use the mark alone, never the wordmark alone.

### 3.4 Logo on backgrounds

- Primary: Deep Green mark on Cream or white.
- On Deep Green or Ink backgrounds, use the mark as is. Its rounded square already carries the brand colour.
- Never place the horizontal logo on a busy photo. Use a Cream or white panel behind it.

## 4. Colour

Warm cafe colours with one clear action colour. Green carries trust and money. Amber carries the tap, the deal, and the ready signal. Cream keeps screens warm instead of clinical white. Chili is reserved for late and danger, so it always means something.

| Token | Hex | Use |
| --- | --- | --- |
| Deep Green | #073F30 | Logo background, headers, primary dark surface |
| Mez Green | #0B6B4F | Primary buttons, links, success |
| Tap Amber | #F2A81D | Tap point, highlights, deals, ready state, focus ring |
| Cream | #FFF7EA | App background, cards on green, warm surfaces |
| Ink | #12211B | Body text |
| Muted | #5C6B64 | Secondary text, captions, disabled labels |
| Chili | #D64524 | Late orders, voids, errors, destructive actions only |

### 4.1 Contrast, measured

Contrast ratios computed from the hex values above. Normal text needs at least 4.5 to 1.

| Pair | Ratio | Verdict |
| --- | --- | --- |
| Ink on Cream | 15.68 to 1 | Body text, approved |
| Cream on Deep Green | 11.20 to 1 | Text on dark, approved |
| Cream on Mez Green | 6.11 to 1 | Button text, approved |
| Mez Green on white | 6.50 to 1 | Links and text, approved |
| Muted on white | 5.61 to 1 | Secondary text, approved |
| Ink on Tap Amber | 8.26 to 1 | Text on amber, approved |
| Chili on white | 4.43 to 1 | Large text and icons only, never body text |
| Mez Green on Tap Amber | 3.22 to 1 | Graphics only, never text |

### 4.2 Colour rules

- One primary action per screen, in Mez Green. Amber highlights, it does not compete.
- Status colours never change meaning: green is done or synced, amber is waiting or ready, chili is late or failed.
- No gradients in the product UI. Flat colour keeps low-end phones fast and screens readable in bright cafe light.
- Dark mode, if added later, uses Deep Green surfaces with Cream text, keeping the same token meanings.

## 5. Typography

| Use | Typeface | Notes |
| --- | --- | --- |
| Wordmark and headings | Plus Jakarta Sans | ExtraBold for the wordmark, Bold for headings, free on Google Fonts |
| UI, bills, and prices | Inter | Variable weights, tabular numbers for money and timers, clearest at small sizes |
| Urdu text | Noto Nastaliq Urdu | Only where Urdu script is shown |
| Receipts and KOT | Printer built-in mono | Thermal printer limitation, layout carries the brand |

Rules:

- Money always uses tabular numbers and the Rs prefix, for example Rs 1,250. Never decimals for rupees in the UI.
- Minimum UI text size is 14 px. Item names on order tiles are at least 16 px, prices at least 15 px semibold.
- Headings are short and plain: Today, Tables, Kitchen, Day Closing. No marketing words inside the product.
- Sentence case everywhere. No all-caps labels except the kitchen screen table number.

## 6. Voice and language

MezTap talks like a helpful senior waiter, not like software.

- Short sentences. One idea per line.
- Plain words: bill, table, kitchen, cash, udhaar, hisaab. Never invoice workflow, synchronisation status, or transaction ledger in staff-facing copy.
- Errors say what happened and what to do: Printer nahi mila. Bill save ho gaya hai, dobara print kar lein. The English equivalent keeps the same structure.
- App copy is Roman Urdu by default with an English toggle in Settings and on sign-in and setup (Decisions D-21). The choice is stored per device. Cafe-standard words stay English in both languages: Order, Table, Kitchen, Bill, Menu, Cash, Card, Discount, and Hisaab stays Hisaab. Examples: Kitchen mein bhejo, Bill banao, Table khaali hai, Aaj ki sale, Din band karo, Udhaar likho.
- Documentation, repo copy, and formal material stay English. Tagline and sales material may use Roman Urdu.
- Never blame the user. Never use technical error codes in staff-facing messages.
- Numbers before adjectives. Live in 10 minutes beats blazing fast onboarding.

## 7. Brand in the product

- App icon on the home screen is the full-bleed mark. The installed app name is MezTap.
- Splash and login screens: Deep Green background, mark centred, tagline below in Cream.
- Bottom navigation icons are simple line icons with text labels. Icons never appear without labels for staff roles.
- The Send to Kitchen and Bill buttons are the largest elements on their screens, in Mez Green with Cream text.
- Kitchen screen uses Ink text on Cream cards, amber for ready, chili only when late. Readable from across the kitchen.
- Receipt header carries the outlet name first and a small MezTap line at the foot: Bill by MezTap. The outlet is the hero, MezTap is the tool.
- Empty states teach the next action: No tables yet. Add your first table. Never a blank screen.

## 8. Brand applications

| Application | Treatment |
| --- | --- |
| README and website | Horizontal logo, Cream background, tagline under the headline |
| App and PWA icon | Full-bleed mark, no text |
| QR table stand | Mark, outlet name, Scan for menu, tagline at the foot |
| Receipt and KOT | Outlet name large, MezTap credit small at the foot |
| WhatsApp profile and receipts | Mark as profile image, MezTap name, tagline in about line |
| Social posts | Cream or Deep Green background, one message, real outlet photos over stock photos |
| Sales demo | Owner's own menu on the phone within 10 minutes. The demo is the brand experience |
| Visiting card and sticker | Mark plus wordmark, tagline, WhatsApp number, QR to trial |

## 9. Misuse

- Do not stretch, rotate, outline, shadow, or recolour the mark.
- Do not place the mark on chili, amber, or photographic backgrounds without a Cream or white panel.
- Do not write the name as Mez Tap, Meztap, or MezTap POS in the logo.
- Do not use chili for decoration, offers, or branding. Chili means late or danger.
- Do not use stock photos of foreign cafes in sales material. Real Pakistani outlets only, with permission.
- Do not promise what the product does not do yet. Planned features are labelled planned, in brand material exactly as in documentation.

## 10. Name clearance watchlist

Name checks were run on 22 December 2026. The results below separate verified facts from pending checks. Nothing here is a trademark clearance, and no money is spent on the name until the pending checks pass and purchase is explicitly approved.

### 10.1 Verified checks, 22 December 2026

| Check | Result | Evidence |
| --- | --- | --- |
| meztap.com | No registration record found | RDAP lookup at rdap.verisign.com returned HTTP 404, checked twice, with a registered control domain returning a full record on the same endpoint. Registrar price not verified. A 404 does not guarantee the name is registrable, it may be reserved or premium priced at checkout |
| getmeztap.com | No registration record found | RDAP lookup redirected to rdap.verisign.com and returned HTTP 404. Registrar price not verified, same caveat |
| meztap.pk | Not registered | PKNIC lookup at pk6.pknic.net.pk returned: Domain not found: meztap.pk. This domain is not registered and may be available for registration to you. PKNIC price Rs 2,100 per year for registrants based in Pakistan, per pknic.net.pk. Reserved or blocked names are only determined at registration time |
| Google Play | No exact-name MezTap app found | Play search for MezTap on 22 December 2026 returned 30 unrelated near matches and no exact match. Play search is relevance ranked and region dependent, so this does not prove no such app exists anywhere |
| Facebook handle meztap | Taken | facebook.com/meztap resolves to an existing personal profile with username @meztap. A MezTap Page needs a different username unless the handle is released |
| Instagram handle meztap | Not verified | No profile found in search, and logged out profile checks returned no public data. A missing profile does not prove availability, platforms reserve names. Recheck from a logged in account |
| Threads handle meztap | Not verified | No profile found in search, logged out check inconclusive. Threads usernames follow Instagram usernames, recheck together |
| TikTok handle meztap | Not verified | No profile found in search, profile page returned no extractable data. Availability is not verified |

### 10.2 Pakistan trademark route, pending

No search of the Pakistan trademark register has been done yet. The route, verified from IPO-Pakistan pages at ipo.gov.pk on 22 December 2026:

- Official body: Intellectual Property Organization of Pakistan, Trade Marks Registry, Karachi.
- A free official online search is not confirmed live. Secondary sources report E-Search listed as coming soon in late 2026. Direct confirmation is pending. The online Trade Marks Journal lists accepted applications only and is not the full register.
- Proper search: Form TM-55 under Rule 87, Rs 1,000 for one mark in one class, paid by Pay Order or Bank Draft to Director General, IPO-Pakistan. Published average search report time is fifteen days.
- Relevant classes: Class 9 for downloadable software and cash registers, Class 35 for business services to cafes, Class 42 for hosted software and software development. Each class is a separate search and application, so a three-class TM-55 search costs Rs 3,000 in official fees.
- Filing, if MezTap proceeds: Form TM-1 at Rs 3,000 per class, registration fee Form TM-11 at Rs 9,000 per class, Rs 12,000 official fees per class from filing to registration before agent or lawyer fees. Registration lasts 10 years from filing, renewable.
- A clear search does not guarantee registration. The Registry examines after filing and third parties can oppose after publication. A trademark lawyer reviews before filing, and before charging customers.

### 10.3 Close names watchlist

Close names already in or near this market:

| Close name | What it is | Risk for MezTap |
| --- | --- | --- |
| [MezbanPOS](https://mezbanpos.com/) | Restaurant POS for Pakistan, listed at Rs 5,000 per month per location | Same country and same buyers. The shared Mez opening can cause confusion in spoken sales conversations |
| [Mezbaan](https://kova.mezbaanapp.com/business-and-payments) | Restaurant technology platform in Pakistan, listed from PKR 4,000 per month | Same country and same buyers, with a similar opening sound |
| [MezaTap](https://www.mezatap.com/developers) | Loyalty connection for tills and POS products | One extra letter, and it sits next to POS products |
| [MiseTap](https://misetap.com/) | Restaurant platform for India | Similar sound and the same restaurant workflow, in a neighbouring market |
| MEZ-TAP LTD | UK company number 10761423, incorporated 9 May 2017, licenced restaurants, Ormskirk, Lancashire. Active with proposal to strike off when checked 22 December 2026 | Near identical name in restaurants, outside Pakistan. Does not block Pakistan use on its own, matters if MezTap expands abroad |

Differentiation rules that follow from this list:

- Always say and write the full name MezTap, never Mez on its own.
- Pair the name with the tagline in first contact, so the table and tap meaning lands before any similar name comes to mind.
- Keep the Deep Green and Tap Amber identity consistent everywhere, so recognition does not depend on the name alone.
- Do not use host, mehman, or mezban imagery in brand material. MezTap is a table, not a host.

## 11. Asset register

| Asset | Path | Status |
| --- | --- | --- |
| Logo mark | `assets/brand/meztap-mark.svg` | Done, v1 |
| App icon | `assets/brand/meztap-app-icon.svg` | Done, v1 |
| Horizontal logo | `assets/brand/meztap-logo-horizontal.svg` | Done, v1, outline wordmark before public launch |
| Logo concept, tap target | Local concept file, not in repository | Image-generated concept approved 22 December 2026 and redrawn as the SVG assets above with a thicker ring |
| Logo concept, side ripple | Local concept file, not in repository | Image-generated alternate, rejected because it reads as a signal symbol |
| Favicon set | To be generated from the mark at build time | Planned |
| PWA icon set 192 and 512 | To be generated from the app icon at build time | Planned |
| QR table stand template | Print-ready file | Planned |
| Social profile and cover | Mark plus tagline | Planned |

Every new brand asset is added to this register in the same commit that adds the file, following the documentation standard in the Blueprint, section 19.

## 12. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | First brand guide: idea, name rules, tap target logo, Plus Jakarta Sans wordmark with amber dot, colour with measured contrast, typography, voice, applications, misuse, name clearance watchlist, asset register |
| 1.1 | 22 December 2026 | Name clearance evidence recorded in section 10: domains, Google Play, social handles, IPO-Pakistan trademark route, MEZ-TAP LTD added to watchlist. No clearance claimed, trademark search pending |
