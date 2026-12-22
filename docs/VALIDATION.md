# MezTap Validation Plan

**Tagline:** Table se kitchen tak, aik tap mein.

**One line:** This plan tests, alongside the Phase 1 build, whether small cafes and fast food outlets in Karachi have the problems MezTap is built for, whether menu photo extraction and the 3-tap order work in real conditions, and whether owners will pay Rs 999 per month.

| Field | Value |
| --- | --- |
| Document | Validation Plan |
| Version | 1.1 |
| Status | Phase 1 app built 22 December 2026, validation runs alongside on the real app in `app/`, not yet pilot tested |
| Date | 22 December 2026 |
| Owner | [Abdul Hayy Khan](https://abdulhayykhan.dev) |
| Related documents | [Blueprint](BLUEPRINT.md), [Brand Guide](BRAND.md), [PRD](PRD.md), [Roadmap](ROADMAP.md), [Features](FEATURES.md), [Marketing](MARKETING.md), [README](../README.md) |

## Contents

1. Purpose and principles
2. Validation sequence at a glance
3. Owner interviews: 10 owners
4. Menu-card extraction test
5. Waiter prototype timing test
6. Pilot: 3 outlets
7. Results templates
8. Gates and kill criteria
9. Ethics, privacy, and data handling
10. Change log

## 1. Purpose and principles

The Blueprint, section 15, is the source of truth for this plan. Direction changed on 22 December 2026: the final Phase 1 product was built in `app/` and validation runs alongside it on the real app, see Decisions D-18 and D-20. The evidence requirement did not change. Each test in this document checks one assumption that could kill the idea, and each test has a pass rule written before the test is run, so the result cannot be explained away afterwards.

Principles for every test:

- **Real outlets, real rush, real menus.** No test result counts if it was produced on a clean sample, a quiet hour only, or a friendly outlet that would say yes to anything.
- **Record exact words and exact numbers.** Owner quotes are written down as spoken. Timings, counts, and accuracy figures come from a stopwatch or a count, never from memory.
- **Do not pitch.** The interview learns. The waiter timing test observes. Selling starts only at the pilot and first paying outlet stage in the Blueprint, section 15.
- **Preparation only until fieldwork is approved.** This document prepares the scripts, protocols, and templates. No owner is contacted under this version of the plan. Testing surfaces are the real app in `app/` and demo outlet mode where suitable. The prototype is design reference only and receives no deployment or testing effort.
- **Honest limits.** A failed gate is a result, not an embarrassment. It is recorded in section 7 and acted on under section 8.

### 1.1 Fixed targets from the Blueprint

These numbers are fixed before building, Blueprint section 3. Every protocol below measures against them and no other numbers.

| Measure | Target |
| --- | --- |
| One-time setup | Under 10 minutes |
| One dine-in order | Under 30 seconds |
| Order to kitchen screen or KOT | Under 5 seconds |
| Day closing | Under 2 minutes |
| New staff training | Under 15 minutes |
| Menu extraction accuracy | At least 90 percent of items and prices correct before owner confirmation |
| Counter plan price to test | Rs 999 per month |
| Profit plan price, later phase | Rs 2,499 per month |

## 2. Validation sequence at a glance

| Step | Test | Sample | Gate question | Section |
| --- | --- | --- | --- | --- |
| 1 | Owner interviews | 10 owners | Is the pain real, frequent, and costly, and will owners pay monthly? | 3 |
| 2 | Menu-card extraction test | 10 real menu cards | Is extraction at least 90 percent correct before owner confirmation? | 4 |
| 3 | Waiter timing test on the real app | Waiters in real outlets, quiet hour first | Can a waiter send a dine-in order in under 30 seconds? | 5 |
| 4 | Pilot | 3 outlets, free during pilot | Do the section 3 numbers hold in a real rush, and does the owner open the dashboard unprompted? | 6 |
| 5 | First paying outlets | 10 outlets | Does the live 10-minute setup demo convert to Rs 999 per month? | Blueprint section 15 |

Steps run alongside the built Phase 1 app. Step 2 and step 3 can run in parallel. Owner demo, menu extraction test, waiter timing, and pilot all run on the real app in `app/`, using demo outlet mode where suitable, and a real outlet menu with permission where the protocol requires it. The pilot starts only after steps 1 to 3 pass or have a recorded, accepted reason to proceed.

## 3. Owner interviews: 10 owners

### 3.1 Purpose

Learn how 10 small cafe and fast food owners in Karachi actually run orders, kitchen tickets, cash, staff trust, phones, internet and power cuts, printing, and udhaar today, what their current system costs, and only at the very end, how they react to Rs 999 per month and to setup in about 10 minutes from a photo of the menu card.

The interview succeeds if it produces exact words, real numbers, and a clear yes or no on a pilot conversation later. It fails if it produces polite agreement with a pitch.

### 3.2 Who to pick

Pick owners who match the first segment in the Blueprint, section 2:

| Criterion | Pick |
| --- | --- |
| City and area | Karachi first. Spread across at least 3 areas so one street does not decide the result |
| Outlet type | Small cafe or fast food outlet. Dine-in plus takeaway, with some phone or WhatsApp delivery if present |
| Size | 5 to 20 tables, 1 branch, about 3 to 10 staff |
| Owner pattern | Owner is not always at the counter, at least some of the day |
| Staff phones | Staff already carry Android phones |
| Current system | Mix on purpose: paper only, a basic billing app, and an existing POS. At least 3 of the 10 should already pay for some system, so cost answers are real |
| Relationship | Warm introduction where possible, cold walk-in where not. No more than 3 close personal contacts, so politeness does not skew the result |

Do not pick roadside dhabas that will not pay monthly, and do not pick large chains already locked into another system. The Blueprint, section 2, names both as not the first customer, and both waste the sample.

Record for every owner: outlet type, area, tables, staff count, and current system, using the template in section 3.7. An interview with an outlet outside the segment is kept as a note and does not count toward the 10.

### 3.3 How to approach

1. **Timing.** Go in a quiet hour, never in rush. Late morning or mid-afternoon, based on the outlet type. If the owner is busy, ask for a better time and leave.
2. **Length.** Ask for 20 minutes. Keep to it. A short, respected interview earns the pilot conversation later.
3. **Introduction.** One line, no pitch: a student in Karachi studying how small cafes and fast food outlets handle orders and daily cash, asking owners what actually goes wrong, not selling anything today.
4. **Setting.** Sit where the owner can see the counter. Offer tea only if the outlet serves it and the owner accepts easily. Do not create an obligation.
5. **Close.** Thank the owner, repeat the one problem they named most strongly in their own words, and make the closing ask in section 3.6.7.
6. **Same day write-up.** Complete the note-taking template in section 3.7 the same day, while exact words are still exact.

### 3.4 The do-not-pitch rule

- Do not describe MezTap features during questions 1 to 16. No screens, no feature list, no competitor comparison, no price.
- Do not correct the owner, argue with the current system, or promise that software fixes a staffing problem.
- Do not ask leading questions. Ask what happened last time, how often, and what it cost. Let the owner name the pain first.
- Price and setup reaction come only at the end, questions 17 and 18, after the pain is on record in the owner's own words. This order is fixed so the price reaction measures the pain already described, not politeness toward a pitch.
- If the owner asks what is being built, answer in one line and return to the questions: a phone-based order and billing system for small cafes, still being checked with owners before building.

### 3.5 Consent and recording note

- Ask permission before recording audio or taking a photo of the menu card. If the owner says no, take written notes only and continue without comment.
- State plainly what the recording and notes are for: learning, kept private, outlet name not published, no sales call list.
- Sales and cash figures are the owner's private business. Record only what the owner volunteers, in ranges if the owner prefers, and never repeat one outlet's figures to another outlet.
- The menu photo, if given, is used only for the extraction test in section 4. It is not published, not shared, and not used in sales material without separate permission.
- The owner can stop the interview at any point, and can ask for notes or recording to be deleted. Delete on request, on the spot where possible.

### 3.6 Interview script

Ask in the language the owner is comfortable in. Each question is given in English, with a natural Roman Urdu spoken variant for Karachi cafe owners. Ask the question, then stay quiet. Follow every pain answer with the same three probes: when did it last happen, how often does it happen, and what did it cost in money, time, or a lost customer.

#### 3.6.1 Opening and outlet context

**Q1. English:** How long has this outlet been running, and how many tables and staff do you have on a normal day?
**Spoken:** Bhai, ye cafe kitne arse se chal raha hai, aur aam din mein kitni tables aur kitna staff hota hai?

**Q2. English:** Walk me through a normal day here, from opening to closing. Where are you usually, at the counter or away?
**Spoken:** Aam din kaisa guzarta hai yahan, khulne se band hone tak? Aap zyada tar counter par hote hain ya bahar bhi jana parta hai?

#### 3.6.2 Rush hour order mistakes and KOT flow

**Q3. English:** In rush hour, what goes wrong with orders most often? Tell me about the last time it happened.
**Spoken:** Rush ke time par order mein sab se zyada ghalti kahan hoti hai? Aakhri dafa jab aisa hua tha, woh wala waqia sunayein.

**Q4. English:** How does an order travel from the table to the kitchen right now, step by step? Who writes it, who carries it, who reads it?
**Spoken:** Abhi order table se kitchen tak kese jata hai, step by step batayein? Kaun likhta hai, kaun le kar jata hai, aur kitchen mein kaun parhta hai?

**Q5. English:** When an order is wrong, late, or never reaches the kitchen, how do you find out, and what happens to that table's bill?
**Spoken:** Jab order ghalat ban jaye, late ho jaye, ya kitchen tak pohnche hi na, to aap ko pata kese chalta hai? Phir us table ke bill ka kya hota hai?

**Q6. English:** How are changes handled after the order is sent, for example less spicy, no onion, or one item cancelled?
**Spoken:** Order kitchen bhej dene ke baad agar customer bole kam mirch, pyaaz nahi, ya aik item cancel kar dein, to ye tabdeeli kitchen tak kese pohnchti hai?

#### 3.6.3 Day-end cash tally and counter trust

**Q7. English:** At day end, how do you tally the cash? How long does it take, and how often does it not match?
**Spoken:** Din ke aakhir mein cash ka hisaab kese milate hain? Kitna time lagta hai, aur kitni dafa cash match nahi hota?

**Q8. English:** When cash is short, how do you work out where the difference went? Can you prove it, or is it a guess?
**Spoken:** Jab cash kam nikle, to aap kese pata lagate hain ke farq kahan gaya? Saboot mil jata hai ya bas andaza lagana parta hai?

**Q9. English:** Who do you trust at the counter when you are not here? What can that person do without asking you, for example discount, delete a bill, or give udhaar?
**Spoken:** Jab aap yahan nahi hote, counter par sab se zyada bharosa kis par hai? Woh banda aap se pooche baghair kya kya kar sakta hai, jese discount dena, bill khatam karna, ya udhaar de dena?

**Q10. English:** If you are away, how do you know today's sales right now? Do you call, wait for closing, or check something?
**Spoken:** Agar aap bahar hon, to aap ko kese pata chalta hai ke aaj ki sale abhi tak kitni hui hai? Call karte hain, band hone ka intezaar karte hain, ya kuch check kar lete hain?

#### 3.6.4 Current system and cost

**Q11. English:** What do you use today for orders and billing: paper, a register, an app, or a POS? What does it cost you per month, including setup, menu entry, and training if you paid for those?
**Spoken:** Abhi order aur bill ke liye kya istemal karte hain, kagaz, register, koi app, ya POS system? Mahine ka kharcha kitna parta hai, setup, menu dalwana aur training mila kar?

**Q12. English:** What do you like about the current way, and what is the one thing you wish it did that it does not?
**Spoken:** Maujooda tareeqe mein kya cheez achi lagti hai, aur woh aik cheez kya hai jo aap chahte hain ke ho jaye lekin abhi nahi hoti?

#### 3.6.5 Staff phones, internet and power cuts, printer, udhaar

**Q13. English:** Do your waiters and counter staff carry their own Android phones during the shift? Would they use their own phone for orders, or would that be a problem?
**Spoken:** Aap ke waiter aur counter wale staff ke paas duty ke time apna Android phone hota hai? Agar order un ke apne phone se jaye, to woh maan jayenge ya masla hoga?

**Q14. English:** When the internet or electricity goes during service, what stops working here, and what do you do until it returns?
**Spoken:** Service ke darmiyan internet ya bijli chali jaye, to yahan kya ruk jata hai? Wapas aane tak aap log kaam kese chalate hain?

**Q15. English:** Do you have a printer for bills or kitchen tickets? Which kind, and how often does printing create a problem?
**Spoken:** Bill ya kitchen ki parchi ke liye printer hai aap ke paas? Konsa wala hai, aur print ka masla kitni dafa ban jata hai?

**Q16. English:** How do you handle udhaar for regular customers? Where is it written, and how do you remind them to pay?
**Spoken:** Regular customers ke udhaar ka hisaab kese rakhte hain? Kahan likhte hain, aur wapas mangne ke liye yaad kese dilate hain?

#### 3.6.6 Price and setup reaction, ask only at the end

Ask Q17 and Q18 only after Q1 to Q16 are complete. Read them plainly, then stay quiet and record the first reaction word for word before any explanation.

**Q17. English:** If a system on the phones your staff already have handled table orders, kitchen tickets, billing, and day-end cash, and it cost Rs 999 per month with no setup fee and no counter computer, what is your honest first reaction? Too much, fair, or cheap for what it does?
**Spoken:** Agar aap ke staff ke apne phones par hi table order, kitchen ki parchi, bill aur din ke aakhir ka cash hisaab ho jaye, aur mahine ke Rs 999 hon, setup ka koi kharcha na ho aur counter par computer bhi na lagana pare, to aap ka pehla sach wala reaction kya hoga? Zyada hai, theek hai, ya is kaam ke hisaab se kam hai?

Follow-up probes for Q17, in order:

- What would it need to prove in the first month for Rs 999 to feel worth it?
- Who else would need to agree before you paid it?
- How would you prefer to pay monthly: JazzCash, Easypaisa, or bank transfer?

**Q18. English:** Setup would work like this: you take a photo of your menu card, the items and prices appear in a list, you check and confirm them, and the outlet is live in about 10 minutes. No technician visit, no one typing your whole menu. What part of that sounds believable, and what part does not?
**Spoken:** Setup is tarah hoga: aap apne menu card ki photo lein ge, saari items aur prices aik list mein aa jayengi, aap check kar ke confirm kar dein ge, aur takreeban 10 minute mein system chal pare ga. Na technician aayega, na koi baith kar poora menu type kare ga. Is mein konsi baat aap ko mumkin lagti hai, aur konsi nahi lagti?

Follow-up probes for Q18, in order:

- Where is your current menu card, and is it up to date with today's prices?
- Who on your staff would you trust to confirm the item list?
- What would make you stop halfway and go back to paper?

#### 3.6.7 Closing ask: pilot and menu photo

**Q19. English:** Two last things. First, may I take a photo of your menu card today, only to test whether items and prices can be read from it correctly? It will not be published or shared. Second, when a small pilot is ready for 3 outlets, free during the pilot in exchange for honest daily feedback, may I come back and show you first, before you decide anything?
**Spoken:** Aakhir mein do cheezein. Pehli, kya mein aaj aap ke menu card ki photo le sakta hun, sirf ye test karne ke liye ke items aur prices sahi parhe jate hain ya nahi? Ye kahin publish ya share nahi hogi. Dusri, jab 3 outlets ke liye chhota sa pilot tayyar ho, jo pilot ke doran bilkul free hoga, sirf roz ki sach wali raaye chahiye hogi, to kya mein pehle aap ko dikhane aa sakta hun, faisla aap baad mein kar lein ge?

Record both answers exactly: menu photo yes or no, pilot conversation yes, no, or maybe, and any condition the owner names. A maybe with a named condition is worth more than a polite yes with none.

### 3.7 Note-taking template, one per owner

Complete one copy per owner, the same day. Quotes are exact words, in the language spoken. Numbers are the owner's numbers, marked as exact or estimated.

| Field | Entry |
| --- | --- |
| Interview number and date | |
| Area in Karachi | |
| Outlet type | Cafe / fast food / other |
| Tables | |
| Staff on a normal day | |
| Owner at counter | Always / most of the day / part of the day / rarely |
| Current system | Paper / register / app / POS, name if given |
| Current monthly cost | Rs, exact or estimated, setup and training noted separately |
| Rush hour, hours and worst problem | |
| Last order mistake, exact words | |
| KOT flow today, step by step | |
| Day-end tally method and minutes taken | |
| Cash mismatch frequency and size | |
| Counter trust, who and what they can do alone | |
| How owner checks sales while away | |
| Staff phones, own Android yes or no, willing yes or no | |
| Internet and power cut behaviour today | |
| Printer, kind, problems | |
| Udhaar method and reminder method | |
| Reaction to Rs 999 per month, exact first words | |
| Reaction to 10-minute menu-photo setup, exact first words | |
| Menu photo permission | Yes / no |
| Pilot conversation | Yes / no / maybe, with condition named |
| Strongest pain in owner's own words | |
| Red flags seen, section 3.8 | |
| Follow-up agreed, if any | |

### 3.8 Red-flag and kill signals

Record these plainly when they appear. One owner showing a signal is a note. The same signal across most of the 10 is a gate result under section 8.

| Signal | What it sounds like | Why it matters |
| --- | --- | --- |
| No monthly payment at any price | Owner rejects monthly payment itself, not the Rs 999 figure, and names no price that would work | Blueprint kill criterion: owners will not pay monthly at any price that covers support |
| Pain is rare or free | Order mistakes and cash mismatch are described as rare, small, and not worth fixing | No pain, no product. Features will not create demand |
| Owner always at counter and trusts fully | Owner never leaves, cash always tallies, no discount or void worry | The owner dashboard and audit promise has no buyer in this outlet |
| Staff refuse phones | Waiters will not use their own phones, owner will not provide devices, paper is insisted on | Blueprint kill criterion: staff refuse phones and insist on paper |
| Current system already loved and cheap | Existing POS works, costs less, and switching pain is named clearly | Rs 999 must beat a working system, not paper. Record the competitor and price exactly |
| Menu card missing or stale | No printed menu, prices live in memory, card does not match today's prices | Menu-photo setup has nothing to read. Template fallback must carry setup |
| Printer dependence with constant failure | Kitchen refuses screen-only tickets and the printer fails weekly | Blueprint kill criterion: printer problems create more support load than one person can carry |
| Decision maker is someone else | Owner interviewed cannot approve spending or a pilot | Interview does not count toward the 10 until the decision maker is heard |
| Polite yes, no condition, no menu photo | Agrees to everything, gives nothing, names no problem | Politeness, not demand. Weight this interview lowest |

### 3.9 Synthesis after 10 interviews

Within 2 days of the tenth interview, complete the interview results table in section 7.1 and answer, in writing:

1. How many of the 10 named order mistakes, cash tally, or counter trust as a weekly or daily pain, in their own words?
2. How many reacted to Rs 999 per month as fair or cheap, how many as too much, and how many rejected monthly payment itself?
3. How many gave a menu photo, and how many agreed to a pilot conversation?
4. Which current systems and monthly costs were named, exactly?
5. Which red flags repeated, and in how many outlets?

The interview gate is defined in section 8. Do not average away a kill signal.

## 4. Menu-card extraction test

### 4.1 Purpose

Test the headline setup promise, Blueprint sections 4 and 15: a photo of a real menu card returns categories, items, and prices accurately enough that the owner only confirms. Target: at least 90 percent of items and prices correct before owner confirmation. The test runs through the real setup wizard in `app/`: menu photo extraction interface where an endpoint is configured, with owner confirmation of every row as the product flow. Manual and bulk entry results are recorded separately and never reported as extraction accuracy. Demo outlet mode may be used to rehearse the flow, never as extraction evidence.

### 4.2 Sample: 10 real menu cards

- 10 menu cards from real small cafes and fast food outlets in Karachi, collected with owner permission under section 3.5. Interview outlets are the first source. Cards collected any other way still need the outlet's permission.
- Mix on purpose: printed cards, laminated cards, wall menu boards photographed in place, and one-page takeaway menus. At least 3 cards should be visibly messy in the way real cards are: handwritten price corrections, faded print, stickers over old prices, or dense small text.
- Mix of languages as printed: English, Roman Urdu item names, and Urdu script where it appears. Record the mix per card. Do not clean up a card before photographing it.
- A card counts only if it is the menu the outlet actually sells from today. An old card kept in a drawer does not count.

### 4.3 Photo conditions

Photograph each card the way an owner would during setup, on a mid-range Android phone, with no special equipment:

| Condition | Rule |
| --- | --- |
| Device | One mid-range Android phone for all 10 cards. Record the model once |
| Light | Normal outlet light. No flash unless the owner would need it to read the card. Record flash yes or no |
| Angle and distance | Straight on, card filling the frame, all four corners visible. One photo per card side |
| Retakes | Maximum 2 retakes per card, each recorded. The kept photo is the one an owner would accept, not a perfect studio shot |
| Editing | No cropping beyond the card edge, no filters, no contrast fixes. The extraction sees what the owner sends |
| Multi-page menus | One photo per page, pages numbered in order, treated as one card in scoring |

Record per card: outlet type, card type, pages, language mix, visible condition, flash, retakes, and total items on the card counted by hand before extraction. The hand count is the denominator. It is done before seeing extraction output, so the target cannot move.

### 4.4 What to record per card

For each card, keep three artefacts together: the photo, the hand-counted ground truth list of category, item, and price as printed, and the raw extraction output before any human correction. Scoring compares extraction against ground truth only. Owner confirmation is not part of this test, because the 90 percent target is defined before owner confirmation.

Score every ground truth item into exactly one outcome:

| Outcome | Definition |
| --- | --- |
| Fully correct | Item name recognisable as printed, price exact, category correct where the card prints categories |
| Item correct, price wrong | Item found, price missing, misread, or attached to the wrong item |
| Item wrong or missing | Item absent, merged with another item, split into two, or name unreadable |
| Extra item | Extraction invented an item or price not on the card. Counted separately, never netted against correct items |

Variants printed on the card, for example half and full or small and large with separate prices, count as separate ground truth rows, because the owner would need each price confirmed. Deals and combos printed with one price count as one row, with components noted.

### 4.5 Scoring sheet

One row per card. Accuracy percent is defined in section 4.6.

| Card | Outlet type | Card type | Items on card | Items correct | Prices correct | Categories correct | Extra items | Accuracy percent | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | | | | |
| 2 | | | | | | | | | |
| 3 | | | | | | | | | |
| 4 | | | | | | | | | |
| 5 | | | | | | | | | |
| 6 | | | | | | | | | |
| 7 | | | | | | | | | |
| 8 | | | | | | | | | |
| 9 | | | | | | | | | |
| 10 | | | | | | | | | |
| Total | | | | | | | | | |

Column definitions:

- **Items on card:** ground truth rows counted by hand before extraction.
- **Items correct:** rows where the item name is recognisable as printed, whether or not the price is right.
- **Prices correct:** rows where the exact printed price is attached to the correct item.
- **Categories correct:** rows placed in the category the card prints. If the card prints no categories, write n/a and exclude the card from the category total.
- **Extra items:** invented rows, counted on their own.

### 4.6 The 90 percent target, defined

- **Card accuracy percent** = fully correct rows divided by items on card, multiplied by 100. Fully correct means item, price, and category all correct where categories are printed.
- **Overall accuracy percent** = total fully correct rows across all 10 cards divided by total items on card across all 10 cards, multiplied by 100. This weighted figure is the gate number, so a small clean card cannot hide a large messy one.
- Item accuracy and price accuracy are reported beside it: total items correct divided by total items on card, and total prices correct divided by total items on card.
- Extra items are reported as a count and as a rate per card. An extraction that invents items fails trust even at high accuracy, because the owner must hunt for rows that were never on the menu.

### 4.7 Pass and fail rule

| Result | Rule | Next step |
| --- | --- | --- |
| Pass | Overall accuracy at least 90 percent, and no card below 75 percent | Menu-photo setup proceeds to pilot as designed, owner confirms every row |
| Conditional | Overall accuracy 85 to 89.9 percent, or one card below 75 percent | Fix the top failure modes in section 4.8, retest on 10 new cards, pass rule unchanged. Do not retest on the same cards and call it improvement |
| Fail | Overall accuracy below 85 percent after one fix and retest cycle | Blueprint kill criterion is live: menu extraction is too inaccurate on real, messy menu cards. Setup promise is redesigned, for example template-first, before serious building |

The 75 percent single-card floor exists because setup happens one outlet at a time. A strong average with one outlet at 60 percent still produces an owner who abandons setup halfway.

### 4.8 Common failure modes to log

Log every error with card number, item, and mode. Count modes across all 10 cards. The top 3 modes by count are the fix list.

| Failure mode | Example to watch for |
| --- | --- |
| Handwritten price correction misread | Sticker or pen price read as the old printed price, or both prices returned |
| Price attached to wrong item | Two-column layout, price column shifted by one row |
| Variant prices collapsed | Half and full returned as one item with one price |
| Deal contents lost | Combo price correct, components missing or invented |
| Roman Urdu item name mangled | Item name returned in a spelling staff would not recognise on a tile |
| Urdu script item missed | Urdu-only rows skipped or returned empty |
| Category boundary missed | Items after a heading placed in the previous category |
| Faded or low-contrast rows dropped | Light print, laminated glare, shadow across the card |
| Duplicate rows | Same item returned twice from a repeated header or footer |
| Invented items | Plausible cafe items returned that are not on the card |

## 5. Waiter timing test on the real app

### 5.1 Purpose

Test the 3-tap order promise, Blueprint sections 3, 5, and 7.5: table, item, send, with the order in the kitchen. Target: one dine-in order under 30 seconds, in a waiter's hand, on a phone.

### 5.2 Setup

- Real Phase 1 app in `app/`, waiter role: table list, open table, item tiles with categories, modifier chips, send to kitchen, request bill. Use demo outlet mode for practice runs. Timed runs use a real outlet menu entered in the app with owner permission, or demo outlet mode where a real menu is not yet available, with the surface recorded plainly. The prototype is design reference only and is not tested.
- App menu uses a real outlet menu from section 4 where available, with real item names and prices, favourites first, so tile finding is realistic. Demo seed menu runs are labelled demo and do not count as real-menu evidence.
- Test on a mid-range Android phone, one hand, standing, at normal counter or table-side distance. Seated desk testing does not count.
- Run in a quiet hour in a real outlet where possible, with the owner's permission. If no outlet is available yet, run with working waiters outside service and record that limit plainly.
- One short demonstration, under 2 minutes, then no help during timed runs. Help given during a run is recorded and the run is marked assisted.

### 5.3 Tasks

Each waiter performs the same scripted order, read aloud once before the run:

| Task | Script | Done when |
| --- | --- | --- |
| A. Open table and first round | Open table T5. Add 3 items: one burger, one fries, one cold drink. Add one modifier to the burger, for example extra cheese or less spicy. Send to kitchen | Send confirmation is visible on screen |
| B. Round 2 on the same table | Reopen table T5. Add 1 chai and 1 dessert item. Send to kitchen | Second send confirmation is visible |
| C. Request bill | On table T5, request the bill for the counter | Bill requested state is visible on the table |

Item names in the script are replaced with exact items from the app menu before testing, and the script is then fixed for every waiter. Changing the script mid-test invalidates comparison.

### 5.4 Timing method

- Stopwatch timing by the observer, not self-reported. Start Task A when the waiter taps the table list with the script already heard. Stop at the send confirmation. Start and stop Tasks B and C the same way, at first tap and at visible confirmation.
- Each waiter runs the full script 3 times: run 1 is learning, runs 2 and 3 are timed for the gate. All 3 times are recorded.
- Record per run: waiter code, run number, Task A seconds, Task B seconds, Task C seconds, errors, backtracks, wrong tile taps, modifier found without help yes or no, assisted yes or no.
- Report the median and the slowest timed run. The median is the gate number. The slowest run is reported because rush hour feels like the slowest run, not the median.

### 5.5 Sample size

- Minimum 5 waiters, from at least 2 outlets, none of them the builder. At least 2 waiters should be staff who did not volunteer as confident phone users, because the pilot will include them.
- If fewer than 5 waiters are available, the test is reported as indicative only and repeated before the pilot gate is called passed.

### 5.6 What to observe

- Where the thumb hesitates: category chips, search, tile grid, modifier chips, or the send button.
- Whether favourites and deals first actually covers the scripted items, or the waiter scrolls and searches.
- Modifier behaviour: found, understood, and applied to the correct item, or skipped under time pressure.
- Quantity handling with large plus and minus buttons, and any accidental double adds.
- Reading distance and light: tile name and price readable at arm's length in outlet light.
- Exact words when stuck. A waiter saying the screen is confusing is data. Record it word for word.
- One-hand use: any moment the second hand comes in, and why.

### 5.7 Pass and fail rule

| Result | Rule | Next step |
| --- | --- | --- |
| Pass | Median Task A time under 30 seconds across timed runs, and at least 4 of 5 waiters complete Task A unassisted by run 3 | Waiter flow proceeds to pilot. Task B and C medians are recorded as the round 2 and bill request baselines |
| Conditional | Median Task A 30 to 45 seconds, or modifier step is the main delay | Fix the observed hesitation point only, retest with at least 3 new waiters, pass rule unchanged |
| Fail | Median Task A above 45 seconds after one fix and retest cycle, or waiters refuse the phone flow | The 3-tap promise is not real yet. Redesign the order flow before pilot. If refusal is the cause, the staff phone kill criterion in section 8 is live |

Training time is noted during this test, demonstration plus first successful unassisted run, against the under 15 minutes target. The formal training measure is taken in the pilot, section 6.

## 6. Pilot: 3 outlets

### 6.1 Purpose and selection

Run the real Phase 1 app in `app/` in 3 real outlets and measure the Blueprint section 3 numbers in a real rush, plus owner dashboard use unprompted and willingness to pay Rs 999 per month when the free pilot ends.

Pick 3 outlets from the interview sample where possible: 5 to 20 tables, owner not always at the counter, staff with Android phones, and a named pain from section 3. At least 1 outlet should currently pay for a system and at least 1 should be on paper today, so both switching paths are tested. Name 5 candidates and pilot the first 3 who agree, as the Blueprint, section 17, requires candidate naming before the pilot.

### 6.2 Free pilot terms

State these terms plainly to each pilot owner before setup, and record agreement:

| Term | Pilot rule |
| --- | --- |
| Price during pilot | Free. No setup fee, no monthly fee, no card |
| Duration | Fixed pilot window agreed with the owner before setup, long enough to include at least 2 full rush weeks and 2 weekly observations |
| In exchange | Daily feedback, honest and specific, and permission to observe one rush hour per week |
| Data | Outlet data belongs to the outlet. Export available. Sales figures are never shared with another outlet or published without permission |
| Support | Stated support hours, stated plainly. Rush hour problems are logged the same day |
| End of pilot | Owner chooses: continue on Counter at Rs 999 per month, or stop and export data. No auto-charge, no lock-in, no pressure visit |
| Honest limits | Pilot infrastructure and known limits are stated before setup, including offline behaviour as defined in the Blueprint, section 11 |

### 6.3 Success metrics tied to Blueprint targets

Measure every metric in real service. A metric measured only in a demonstration does not count toward the pilot gate.

| Metric | Blueprint target | How measured in pilot | Pass evidence |
| --- | --- | --- | --- |
| One-time setup | Under 10 minutes | Stopwatch from wizard start to guided test order complete, owner holding the phone, menu photo path where a card exists | Each outlet setup time recorded. Median under 10 minutes, slowest reported |
| One dine-in order | Under 30 seconds | Observed timed orders in rush and quiet hours, waiter phone, table open to send confirmation | Median under 30 seconds in rush. At least 20 timed orders per outlet across the pilot |
| Order to kitchen screen or KOT | Under 5 seconds | Send tap timestamp to kitchen screen card visible or KOT print start, sampled in rush | Median under 5 seconds. Every sample above 5 seconds logged with cause, for example connection state |
| Day closing | Under 2 minutes | Stopwatch from day closing open to closed day summary, owner or manager PIN, expected versus counted cash | Median under 2 minutes across at least 7 closings per outlet. Cash difference recorded every closing |
| New staff training | Under 15 minutes | Time from first demonstration to first unassisted correct order, per new staff member | Every trained staff member recorded. Median under 15 minutes, slowest reported |
| Owner dashboard unprompted use | Owner opens dashboard unprompted, Blueprint section 15 | Dashboard opens by owner with no reminder that day, counted per week, plus owner exact words on what they checked | At least 2 of 3 owners open the dashboard unprompted in the final pilot week |
| Willingness to pay | Rs 999 per month, Counter plan | Direct ask at pilot end, after results are shown: continue at Rs 999 per month, yes or no, and payment method preference | At least 2 of 3 owners say yes at Rs 999 per month. A yes with a named condition is recorded with the condition |
| Billing never stops | Offline first, Blueprint sections 3 and 11 | Every internet or power cut during pilot logged: orders taken, bills saved, sync result on reconnect | Zero bills lost. Any duplicate or missing bill is a pilot-blocking defect |
| Support load | One person can carry it, Blueprint section 18 | Support contacts per outlet per week, by cause, printer causes counted separately | Cause table completed. Printer support load judged against the kill criterion in section 8 |

The Profit plan at Rs 2,499 per month is a Phase 2 offer, Blueprint section 14. It is not sold in the pilot. Pilot willingness to pay is tested at Rs 999 only, so the Phase 1 value stands or falls on its own.

### 6.4 Observation cadence

| Cadence | Activity |
| --- | --- |
| Setup day | Observe full setup and first service. Time setup, training, and first 5 orders. Log every hesitation |
| Daily | Short owner feedback, 5 minutes maximum: what broke, what was slow, what was better than paper. Check sync status and unsynced bill count. Log support contacts |
| Weekly | Observe one full rush hour per outlet, in person, timing orders and kitchen arrival, noting workarounds staff invent. Review the week metrics table with the owner |
| Mid-pilot | Metrics review against section 6.3. Fix rush-hour problems only, Blueprint section 16. No new feature promises |
| Final week | Dashboard unprompted use count, day closing times, cash difference trend, support cause table |
| Pilot end | Results shown to owner in plain numbers, willingness to pay ask at Rs 999 per month, continue or export and stop decision recorded |

Staff workarounds observed in rush are treated as product defects until proven otherwise. If staff return to paper for any step, record the step, the reason in their words, and the time of day.

### 6.5 Pilot exit rule

The pilot passes if the section 6.3 targets hold in a real rush in at least 2 of 3 outlets, no bill was lost to offline or sync failure, and at least 2 of 3 owners agree to continue at Rs 999 per month. Any other outcome goes to section 8 before first paying outlet outreach begins.

## 7. Results templates

Copy each table per test run. Empty cells are filled during fieldwork. A table with estimates instead of measured values is marked estimated in the notes column.

### 7.1 Interview results, 10 owners

| No. | Area | Type | Tables | Current system | Monthly cost Rs | Strongest pain | Rs 999 reaction | 10-minute setup reaction | Menu photo | Pilot talk |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | | | | | |
| 2 | | | | | | | | | | |
| 3 | | | | | | | | | | |
| 4 | | | | | | | | | | |
| 5 | | | | | | | | | | |
| 6 | | | | | | | | | | |
| 7 | | | | | | | | | | |
| 8 | | | | | | | | | | |
| 9 | | | | | | | | | | |
| 10 | | | | | | | | | | |

Summary counts: pain weekly or daily, of 10. Rs 999 fair or cheap, of 10. Monthly payment rejected itself, of 10. Menu photos given, of 10. Pilot conversations agreed, of 10.

### 7.2 Extraction results, 10 menu cards

Use the scoring sheet in section 4.5 as the results table. Add the summary block below it:

| Summary | Value |
| --- | --- |
| Total items on cards | |
| Fully correct rows | |
| Overall accuracy percent | |
| Item accuracy percent | |
| Price accuracy percent | |
| Category accuracy percent, cards with categories only | |
| Extra invented items, total | |
| Lowest single card accuracy percent | |
| Top 3 failure modes by count | |
| Gate result | Pass / conditional / fail |

### 7.3 Timing results, waiter timing on the real app

| Waiter | Outlet | Run | Task A seconds | Task B seconds | Task C seconds | Errors | Assisted | Exact words when stuck |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W1 | | 1 | | | | | | |
| W1 | | 2 | | | | | | |
| W1 | | 3 | | | | | | |
| W2 | | 1 | | | | | | |
| W2 | | 2 | | | | | | |
| W2 | | 3 | | | | | | |
| W3 | | 1 | | | | | | |
| W3 | | 2 | | | | | | |
| W3 | | 3 | | | | | | |
| W4 | | 1 | | | | | | |
| W4 | | 2 | | | | | | |
| W4 | | 3 | | | | | | |
| W5 | | 1 | | | | | | |
| W5 | | 2 | | | | | | |
| W5 | | 3 | | | | | | |

Summary: median Task A seconds, timed runs only. Slowest Task A seconds. Waiters unassisted by run 3, of 5. Main hesitation point. Gate result: pass, conditional, or fail.

### 7.4 Pilot results, 3 outlets

| Metric | Target | Outlet 1 | Outlet 2 | Outlet 3 | Notes |
| --- | --- | --- | --- | --- | --- |
| Setup minutes | Under 10 | | | | |
| Dine-in order seconds, rush median | Under 30 | | | | |
| Order to kitchen seconds, median | Under 5 | | | | |
| Day closing minutes, median | Under 2 | | | | |
| New staff training minutes, median | Under 15 | | | | |
| Dashboard unprompted opens, final week | At least 2 of 3 owners | | | | |
| Continue at Rs 999 per month | At least 2 of 3 owners yes | | | | |
| Bills lost in offline or sync failure | Zero | | | | |
| Support contacts per week, printer causes separate | Recorded, judged in section 8 | | | | |
| Cash difference trend at day closing | Recorded every closing | | | | |

## 8. Gates and kill criteria

Gates are decided on the recorded tables in section 7, not on enthusiasm. Each gate has three outcomes: proceed, fix and retest once under the same rule, or stop and redesign. A gate is never passed by lowering the target after seeing the result.

| Gate | Proceed when | Fix and retest when | Stop or redesign when |
| --- | --- | --- | --- |
| Interviews, 10 owners | At least 6 of 10 name order mistakes, cash tally, or counter trust as a weekly or daily pain, and at least 5 of 10 react to Rs 999 per month as fair or cheap, and at least 3 agree to a pilot conversation | Pain is real but price reaction is split, with named conditions that Phase 1 can meet | Most owners reject monthly payment itself, or pain is rare and costless across the sample |
| Extraction, 10 cards | Overall accuracy at least 90 percent, no card below 75 percent | Overall accuracy 85 to 89.9 percent, retest on 10 new cards | Below 85 percent after one fix and retest cycle |
| Waiter timing | Median order under 30 seconds, at least 4 of 5 waiters unassisted by run 3 | Median 30 to 45 seconds, fix hesitation point, retest with new waiters | Median above 45 seconds after one fix and retest, or staff refuse phones |
| Pilot, 3 outlets | Section 6.3 targets hold in rush in at least 2 of 3 outlets, zero bills lost, at least 2 of 3 owners continue at Rs 999 per month | One outlet fails on a fixable rush problem, fix and extend that outlet pilot once | Targets fail in rush across outlets, bills are lost, or owners will not continue at Rs 999 |

### 8.1 Kill criteria, from Blueprint section 15

Each criterion below is checked by a named test before serious building. If a criterion is met, the idea in its current form stops, and the decision and evidence are recorded in the decision log required by the Blueprint, section 19.

| Kill criterion, Blueprint section 15 | Checked by | Evidence that triggers it |
| --- | --- | --- |
| Owners will not pay monthly at any price that covers support | Interviews Q17, pilot end ask | Most of 10 owners reject monthly payment itself, or pilot owners will not continue at Rs 999 per month after targets were met |
| Staff refuse phones and insist on paper | Interviews Q13, waiter timing test, pilot rush observation | Waiters refuse own-phone ordering in test and pilot, and owner will not provide devices |
| Menu extraction is too inaccurate on real, messy menu cards | Extraction test, section 4 | Overall accuracy below 85 percent after one fix and retest on new cards |
| Printer problems create more support load than one person can carry | Interviews Q15, pilot support cause table | Printer causes dominate support contacts across pilot outlets and screen-only kitchen flow is refused |

A kill criterion triggers a redesign decision, not silent continuation. Redesign options, for example template-first setup or a different first segment, are new hypotheses and need their own validation pass under this plan.

## 9. Ethics, privacy, and data handling

- No owner, waiter, or outlet is contacted under this version of the plan. Fieldwork starts only when it is approved and scheduled. The built app and demo outlet mode do not by themselves authorise outreach.
- Consent for recording and menu photos follows section 3.5. Refusal changes nothing about how the owner is treated.
- Interview notes, recordings, menu photos, and pilot sales figures are private working material. They are stored with the project records, never published with outlet names, and never used in sales material without separate permission.
- Competitor names and prices named by owners are recorded as owner-reported, with date. They are not published as verified competitor pricing without a fresh check.
- Exact words are quoted only with the outlet anonymised, for example a 12-table fast food outlet in Karachi, unless the owner agrees to be named.
- Pilot owners can export their data and stop at pilot end, section 6.2. The same respect applies to interview owners who decline the pilot: no repeat pressure visits.

---

MezTap, table se kitchen tak, aik tap mein.

## 10. Change log

| Version | Date | Change |
| --- | --- | --- |
| 1.1 | 22 December 2026 | Validation moved onto the real Phase 1 app in `app/`: waiter timing, owner demo, menu extraction test, and pilot use the real app with demo outlet mode where suitable. Prototype is design reference only, no deployment or testing effort on it. Gates and kill criteria unchanged |
| 1.0 | 22 December 2026 | First validation plan: 10-owner interview script with Roman Urdu spoken variants, menu-card extraction test with 90 percent target definition, waiter prototype timing test under 30 seconds, 3-outlet pilot metrics tied to Blueprint targets, results templates, gates and kill criteria from Blueprint section 15 |
