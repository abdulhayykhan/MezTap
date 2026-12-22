# MezTap User Guide

| Field | Value |
| --- | --- |
| Document | User Guide |
| Version | 1.0 |
| Status | Phase 1 built 22 December 2026, not yet pilot tested |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [Features](FEATURES.md), [PRD](PRD.md), [README](../README.md) |

## Contents

1. Start here
2. Owner guide
3. Counter guide
4. Waiter guide
5. Kitchen guide
6. If something goes wrong
7. Change log

## 1. Start here

MezTap runs on the phone you already have. It also works on a tablet, desktop, and laptop in the same app. Install it from the link or QR code your owner gives you. No Play Store wait.

- Bottom tabs: Orders, Tables, Menu, Hisaab. You see only the tabs your role needs.
- Green dot means saved and synced. Yellow dot means saved on this phone and waiting to sync. Keep working. Billing does not stop when the internet goes.
- Enter your 4 digit PIN to switch person on a shared phone. Staff do not need email or password.
- Demo outlet mode is for testing and training. It says demo on screen and uses a seed menu. Never take a real customer bill in demo mode.
- App text is Roman Urdu by default. To read English, tap English on the sign-in screen, in setup, or in Settings. Tap Roman Urdu to switch back. Each phone remembers its own choice, so the waiter phone and owner phone can differ. Words like Order, Table, Kitchen, Bill, Menu, Cash, Card, Discount, and Hisaab stay the same in both.

On desktop, the bill stays open in a side panel, and keyboard shortcuts help with search, quantity, discount, and payment. Nothing is desktop-only.

## 2. Owner guide

### 2.1 First setup, about 10 minutes

1. Open MezTap and start setup.
2. Write outlet name, city, and phone number. City sets tax. If your outlet does not charge tax, set tax to zero.
3. Add your menu. Take a photo of the menu card if extraction is turned on, or type items, or paste many items at once with bulk entry.
4. Check every row: category, item name, price. Fix wrong rows. Confirm every row. Nothing goes live before you confirm.
5. Write how many tables you have. Rename tables later if you want.
6. Keep Kitchen station. Add a chai or coffee counter only if you have one. Move an item to the right station if needed.
7. Add staff: name, role, 4 digit PIN for each person.
8. Turn on the payments you accept: cash, card, JazzCash, Easypaisa.
9. Connect a Bluetooth printer if you have one, or skip. The kitchen screen works without a printer.
10. Do the test order. Table, item, send to kitchen, bill. If this works, you are live.

If you close the app in the middle, open it again. Setup continues where you stopped.

### 2.2 Every day

1. Open Hisaab to see today: total sales, orders, average bill, cash that should be in the drawer, card and wallet totals, udhaar given today.
2. Check top items and busy hours when you plan staff and stock.
3. Check discounts and voids. Each one shows who did it and why.
4. If the dot is yellow, check last sync time and unsynced bills. Do not delete app data.

### 2.3 Menu and prices

1. Open Menu.
2. Add or edit category, item, variant, modifier, or deal.
3. Change price when needed. Old bills keep the old price. New bills use the new price after sync.
4. Mark an item unavailable when it finishes. Mark it available when it returns.

### 2.4 Staff and settings

1. Add a new staff member with role and PIN before their first shift.
2. Deactivate a staff member who leaves. Their old actions stay in the record.
3. Set discount limit for cashier. Above the limit, manager PIN is needed.
4. Set service charge on or off. Service charge is separate from tax.
5. Export your data as JSON or CSV any time. Your data belongs to your outlet.

### 2.5 Day closing

1. Open Hisaab at day end.
2. Add expenses: sabzi, doodh, gas, wages, miscellaneous. Add a receipt photo if you want.
3. Count the cash. Write the counted amount.
4. Read expected cash, counted cash, and difference. If there is a difference, check discounts, voids, udhaar, and expenses first.
5. Close the day with your PIN. A closed day cannot be edited. A correction is added as a new entry, so the record stays honest.

Target: day closing under 2 minutes.

## 3. Counter guide

### 3.1 Take an order

1. Open Orders. Choose dine-in, takeaway, delivery, or phone or WhatsApp.
2. For dine-in, choose the table. For delivery or phone, write customer name, phone, and address if asked.
3. Tap items. Use category chips, favourites, deals, or search.
4. If an item has size or half and full, choose the variant. Add modifiers like extra cheese, less spicy, no onion. Write a note if needed, for example kam mirch.
5. Use plus and minus for quantity. Check the total bar at the bottom.
6. Tap Send to Kitchen. For takeaway with no kitchen step, go straight to Bill if your outlet works that way.

### 3.2 Hold, discount, and bill

1. Tap Hold if the customer needs time. Tap the held order to recall it.
2. Add discount by percent or amount if allowed. Above your limit, ask manager to enter PIN. Do not share PINs.
3. Check service charge and tax on the bill.
4. Tap Bill. Choose how the customer pays: cash, card, JazzCash, Easypaisa, split, partial, or udhaar with customer name.
5. For cash, write amount received. Give the change shown.
6. Print the receipt, share it on WhatsApp, or close with no receipt, as the customer wants.

Tax changes by payment method where your city rule needs it. Check the tax line before you take payment.

### 3.3 Tables at the counter

1. Open Tables to see free, occupied, bill requested, and reserved.
2. Tap a table to add items, move the order to another table, merge two tables, or split the bill by item, by person, or by amount.
3. When a waiter requests a bill, the table shows bill requested. Open it and bill as above.

### 3.4 Void and reprint

Void and reprint need a reason. Write the real reason. The owner sees voids in the audit list. Never void a bill to hide cash.

## 4. Waiter guide

Your job is table, item, send. Target: one order under 30 seconds.

1. Open Tables. Tap your table.
2. Tap the items the customer ordered. Add modifier or note, for example less spicy.
3. Check quantity with plus and minus.
4. Tap Send to Kitchen. Wait for the sent confirmation.
5. For round 2, open the same table again, add new items, send again. Each round goes to the kitchen on its own.
6. When the customer asks for the bill, tap Request Bill. The counter sees it.
7. Watch kitchen status: preparing, then ready. Serve when ready.

You do not edit prices, see reports, or see day totals. If a price looks wrong, tell the counter or owner. If the dot is yellow, keep taking orders. Your orders are saved on your phone.

## 5. Kitchen guide

1. Open the kitchen screen for your station. Kitchen items and chai counter items stay separate.
2. Read the card: table number, items, modifiers, note, and time waiting.
3. Tap Preparing when you start.
4. Tap Ready when the order is done. Counter and waiter see ready.
5. Late orders turn red. Do late orders first and tell the counter if there is a delay.
6. If a cancel or change slip comes, read the reason. Do not make a cancelled item.
7. If your outlet uses paper, KOT prints at 58mm or 80mm. If print fails, the screen card is still your order.

## 6. If something goes wrong

| Problem | What to do |
| --- | --- |
| Internet goes | Keep billing. Yellow dot means waiting to sync. Do not delete app data |
| Printer not found | Bill is saved. Reconnect printer and reprint, share receipt on WhatsApp, or use browser print |
| Wrong item sent | Tell kitchen at once, then cancel or change with a reason so the record matches |
| Discount blocked | Discount is above cashier limit. Manager enters PIN, or reduce discount |
| Cash does not tally | Check discounts, voids, udhaar, split and partial payments, and expenses before closing |
| Forgot PIN | Owner resets PIN. Never share PINs |
| Demo label on screen | You are in demo outlet mode. Exit demo before real billing |
| Item price wrong | Owner fixes menu price. Old bill keeps charged price, correction is a new entry |

## 7. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 22 December 2026 | First user guide for owner, counter, waiter, and kitchen, simple English, Phase 1 built and not yet pilot tested |
| 1.1 | 22 December 2026 | Language note added: Roman Urdu default in the app, English toggle, per-device choice, Decisions D-21 |
