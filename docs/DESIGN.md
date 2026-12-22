# MezTap Design System

| Field | Value |
| --- | --- |
| Document | Design System |
| Version | 1.0 |
| Status | Locked for Phase 1 build, 22 December 2026 |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [Brand Guide](BRAND.md), [PRD](PRD.md), [README](../README.md) |

## Contents

1. Design principles
2. Colour tokens
3. Typography
4. Layout and navigation
5. Touch targets and tiles
6. Core components
7. Screen patterns
8. Desktop and tablet expansion
9. Kitchen screen
10. States: empty, loading, error, offline
11. Language
12. Accessibility
13. Change log

## 1. Design principles

MezTap is the calm counter in a busy cafe. Design serves rush hour first.

1. **Mobile first.** Every role works one-handed on a phone. Desktop is the same app expanded, never a separate product.
2. **Three taps.** Table, item, send. Any common flow that needs more taps is redesigned.
3. **One primary action per screen.** Send to Kitchen or Bill, large, in thumb reach at the bottom.
4. **Large over dense.** Big tiles, big numbers, big buttons. A waiter in a rush does not read small text.
5. **Plain words.** Bill, table, kitchen, cash, udhaar, hisaab. No technical words for staff.
6. **Status is always visible.** Sync dot, table state, kitchen elapsed time. Nobody guesses.
7. **Fast on weak hardware.** Flat colour, no gradients, light first load, opens from cache after install.

## 2. Colour tokens

Tokens come from the [Brand Guide](BRAND.md) section 4. Values are exact and verified there with measured contrast.

| Token | Hex | Use |
| --- | --- | --- |
| Deep Green | #073F30 | Logo background, headers, primary dark surface, splash and login |
| Mez Green | #0B6B4F | Primary buttons, links, success, synced state |
| Tap Amber | #F2A81D | Tap point, highlights, deals, ready state, focus ring |
| Cream | #FFF7EA | App background, cards on green, warm surfaces |
| Ink | #12211B | Body text |
| Muted | #5C6B64 | Secondary text, captions, disabled labels |
| Chili | #D64524 | Late orders, voids, errors, destructive actions only |

Colour rules:

- One primary action per screen in Mez Green with Cream text. Amber highlights, it does not compete.
- Status colours never change meaning: green is done or synced, amber is waiting or ready, chili is late or failed.
- Chili is large text and icons only, never body text. Its contrast on white is 4.43 to 1.
- No gradients in the product UI.

## 3. Typography

| Use | Typeface | Weight and size |
| --- | --- | --- |
| Wordmark | Plus Jakarta Sans | ExtraBold, with Tap Amber dot |
| Headings | Plus Jakarta Sans | Bold, sentence case, short and plain |
| UI, bills, prices | Inter | Regular to semibold, tabular numbers for money and timers |
| Urdu text | Noto Nastaliq Urdu | Only where Urdu script is shown |
| Receipts and KOT | Printer built-in mono | Layout carries the brand |

Type rules:

- Minimum UI text size is 14 px. Item names on order tiles are at least 16 px. Prices are at least 15 px semibold.
- Money uses tabular numbers and the Rs prefix, for example Rs 1,250. No rupee decimals in the UI.
- Headings are short: Today, Tables, Kitchen, Day Closing. No marketing words inside the product.
- Sentence case everywhere. No all-caps labels except the kitchen screen table number.
- Bottom navigation icons always carry text labels for staff roles.

## 4. Layout and navigation

### 4.1 Mobile

- Bottom navigation with only 4 tabs: **Orders, Tables, Menu, Hisaab**.
- Primary actions sit in thumb reach at the bottom of the screen.
- A sticky total bar on every order screen shows the running total and one large primary button: Send to Kitchen, or Bill.
- Categories are horizontal chips above the item grid. Favourites and deals come first.
- Search and voice search are always visible on order screens.
- Sync status is a simple green or yellow dot in the header. Green means synced, yellow means waiting to sync. No technical words.
- Role switching on a shared device is by PIN in under 3 seconds.

### 4.2 Role visibility

Navigation shows only what the role may use. The waiter sees tables and orders, never price editing, reports, or day totals. The kitchen sees the kitchen queue. Hisaab is owner and manager territory.

## 5. Touch targets and tiles

Design values for Phase 1. They are verified against the running app during the build and corrected here in the same commit if they change.

| Element | Value |
| --- | --- |
| Minimum touch target | 48 px height and width |
| Primary action button | Full width of the sticky bar, at least 56 px tall |
| Item tile, mobile | 2 columns minimum, 3 columns on wider phones, tile at least 96 px tall |
| Item tile content | Photo, name at least 16 px, price at least 15 px semibold |
| Quantity plus and minus | At least 48 px targets, quantity number tabular |
| Modifier chips | At least 44 px tall, selected state in Mez Green |
| Table tile | At least 88 px tall, table number large, state colour, elapsed time |
| Bottom navigation tab | At least 56 px tall, icon plus text label |
| PIN pad key | At least 64 px tall, large tabular digits |

Spacing follows an 8 px rhythm: 8, 16, 24, 32. Screen side padding is 16 px on mobile. Cards use Cream or white surfaces on the Cream app background with a clear border, never heavy shadows.

## 6. Core components

| Component | Behaviour |
| --- | --- |
| Item tile | Tap adds one. Quantity stepper appears on the tile. Long press opens variants and modifiers |
| Modifier sheet | Big selectable chips with price changes, free-text note field, one confirm button |
| Sticky total bar | Item count, total in tabular numbers, one primary button |
| Table tile | State colour: free, occupied, bill requested, reserved. Elapsed time when occupied |
| Kitchen card | Table number large, items, modifiers, note, elapsed timer. Amber when ready, chili when late |
| PIN pad | Large keys, role name shown, rate limited attempts, no email or password for staff |
| Payment sheet | Method buttons: cash, card, JazzCash, Easypaisa, udhaar. Cash shows change calculation. Split and partial supported |
| Audit row | Who, what, when, amount, reason. Used for discounts, voids, and corrections |
| Sync dot | Green synced, yellow waiting. Owner also sees unsynced bill count |

## 7. Screen patterns

### 7.1 Setup wizard

One step per screen, progress always visible, progress saved at every step. Menu extraction results are an editable list with low-confidence rows highlighted. Nothing goes live until the owner confirms every row. The wizard ends with a guided test order.

### 7.2 Counter POS

Order type selector at the top: dine-in, takeaway, delivery, phone or WhatsApp. Category chips, item grid, sticky total bar. Hold and recall are one tap from the order. Discount above the cashier limit asks for a manager PIN in place, without leaving the order.

### 7.3 Tables

Visual table map with state colours and elapsed time. Opening a table shows its running order with rounds separated. Move, merge, and split bill are explicit actions with confirmation, never hidden gestures.

### 7.4 Waiter phone

Table list first, then items, then Send to Kitchen. Request bill is one clear button that alerts the counter. No prices editing, reports, or day totals anywhere in this role.

### 7.5 Owner dashboard

Today first: total sales, order count, average bill, cash expected in drawer, wallet and card totals, udhaar given today. Then top items, busy hours, order type split, discounts and voids with staff names. Last sync time is shown when offline.

### 7.6 Day closing and Hisaab

Expected cash versus counted cash with the difference stated plainly. Expense entry by category with optional receipt photo. Day summary: sales, tax collected, discounts, voids, expenses, net cash. Close with owner or manager PIN. A closed day cannot be edited, only corrected with an audit entry.

## 8. Desktop and tablet expansion

The same PWA expands on a larger screen:

- Left: menu grid. Centre: table map. Right: current bill panel.
- Keyboard shortcuts for search, quantity, discount, and payment.
- USB and LAN thermal printer support at the counter. Bluetooth printing from phone and tablet.
- Owner reports and menu editing are most comfortable here, but never desktop-only.
- A counter tablet uses the desktop layout with touch targets kept large. Tablet is the counter sweet spot for busy outlets.

## 9. Kitchen screen

- Orders arrive by station. Kitchen items and chai or coffee counter items never mix.
- Cards are readable from across the kitchen: table number largest, then items, modifiers, and note, with elapsed time always visible.
- One tap: Preparing. One tap: Ready. Amber means ready, chili means late.
- Cancel or change slips show the reason on screen and can print as a KOT.
- Paper KOT printing to 58mm and 80mm thermal printers is supported. The screen works with no printer at all.

## 10. States: empty, loading, error, offline

- **Empty states teach the next action.** No tables yet. Add your first table. Never a blank screen.
- **Loading** keeps the layout stable. Cached data shows first, fresh data replaces it without jumping.
- **Errors say what happened and what to do.** Printer nahi mila. Bill save ho gaya hai, dobara print kar lein. Never blame the user, never show technical error codes to staff.
- **Offline** is a normal state, not an error. The sync dot turns yellow, billing continues, and unsynced bill count is visible to the owner. Print failure never blocks billing.
- **Destructive actions** such as void require a reason and the right PIN, and use chili only for the destructive button.

## 11. Language

- App text is Roman Urdu by default, English one toggle away (Decisions D-21). Toggle lives in Settings and on sign-in and setup. The choice is stored on the device, per device.
- Cafe-standard words stay English in both languages: Order, Table, Kitchen, Bill, Menu, Cash, Card, Discount, Hisaab. Buttons keep their size and position in both languages, so muscle memory survives a language switch.
- Every user-facing string goes through the translation layer in `app/src/lib/i18n.tsx`. New screens add both languages in the same change. Printed receipts and KOTs are not translated.
- Documentation stays English.

## 12. Accessibility

- Normal text contrast is at least 4.5 to 1, measured in the Brand Guide section 4.1.
- Touch targets are at least 48 px. Primary actions are larger.
- Status is never colour alone: table state, kitchen state, and sync state also carry text or position.
- Text scales with system font size without breaking the order flow.
- Focus ring uses Tap Amber and is always visible for keyboard use on desktop.

## 13. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | First design system: principles, colour and type tokens from the Brand Guide, 4-tab mobile navigation, touch targets and tiles, components, screen patterns, desktop expansion, kitchen screen, states, accessibility |
| 1.1 | 22 December 2026 | Language section added: Roman Urdu default, English toggle, per-device storage, Decisions D-21 |

