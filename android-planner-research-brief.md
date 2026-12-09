# Why Android planner apps gain traction

**Research brief for the AI agent · 29 November 2026**  
Decision: how to position and sell an ad-free Persian Android app with a limited free tier and permanent unlocks. Primary markets: Myket and Cafe Bazaar. Google Play is a separate comparison market.

## 1. Your role and decision

**You are the lead Android product researcher for an independent developer launching in Iran.** Work in Persian and English. Your job is to explain what drew users to comparable apps, why some users paid, and which of those reasons are worth testing here. You are not writing a feature wishlist. Recommend one audience, one free workflow, one paid promise and one test that could make you change your mind.

**The strongest lead:** A Yek Negah reviewer who says they bought a subscription singles out the Persian calendar, attaching a note to a specific day and seeing the notes in an ordered list. That is a better starting point than “users want an all-in-one app”: it describes a task someone valued and tells us what to test. It does not tell us how often other buyers shared that motive. [S2]

### Product under study

- **Working brand:** پگاه | گاه‌شمارِ زندگی (Pegah). Use this name in the analysis and keep it constant across positioning tests.
- **Product:** A Persian daily planner for notes, tasks, reminders, habits and checklists. Use `app-myket-debug-compatible.apk` to inspect workflows.
- **Offer:** No ads or subscriptions. The APK contains fallback prices of **29,000 toman for an individual unlock** and **100,000 toman for `full_version`**. These are not verified live prices. Ask for a store product export and a purchase/restore test on each store.
- **Positioning question:** Which promise gives people a reason to choose the planner: “jot down a thought before you lose it” or “see today’s tasks and reminders on one Persian calendar”? Test the promises under the same brand before building more screens.

### What “success” means in this brief

These are the strongest *comparisons in the researched set*, not a ranking of the most profitable apps. Yek Negah leads the local shortlist on Bazaar installs; Tiklist is the closest local permanent-unlock comparison; Business Calendar Pro has the largest Google Play download band in this shortlist. Report reach, repeat use and purchases as **three distinct outcomes**. A storefront can establish the first; a review can explain one person’s experience; neither establishes the cause of an app’s total sales.

## 2. Iran: why the closest comparisons matter

### Yek Negah (یک نگاه) — the date is the filing system

**Observed:** 130,000 installs on Bazaar; 42,000 downloads on Myket. Tap a date in the Persian calendar to see its events and notes. Irregular repeats can be set by picking individual days; a filtered widget surfaces events without opening the app. Five events and five notes are free. [S1–S2]

**Why it mattered:** A Myket reviewer explicitly praises writing a note against a Persian date, finding it again in an ordered list, and says they bought a subscription. This is evidence that a local calendar and notes work well *together* for at least one payer. Another user who liked the app could not work out how to set an advance alert. A feature’s existence is not proof people can use it. [S2]

**What to test here:** Let someone tap a Jalali date, save a note or a task, then find it in an upcoming list. Compare that with entering through separate tool tabs. Measure successful retrieval without help. Do not copy Yek Negah’s subscription or credit all its reach to the calendar; search traffic for a Persian calendar could also explain installs.

### Tiklist (تیک‌لیست) — the reason to upgrade is concrete

**Observed:** 31,000 installs on Bazaar; 44,000 downloads on Myket. The free version lets someone use two lists with five items each. The permanent, transferable unlock adds capacity, voice attachments, editing of repeating items and hourly recurrence. It also supports Jalali and Gregorian dates. [S3–S5]

**Why it may work:** Someone can finish a short shopping list before paying; item six makes the offer easy to understand. The evidence cuts both ways: one Myket reviewer objects specifically to paying past five items, while another likes the utility but reports a failed backup restore. We know the limit is noticed, not whether it converts more people than it drives away. [S4]

**What to test here:** Compare a usable free checklist plus a paid expansion with a completely locked checklist page. Track completed lists, refunds and receipts per new install, not just how many people see the paywall.

### What the smaller reminder apps add

Reviewers of a Myket app with **3,000 downloads** ask how to set an alert and recover data on a new phone. A separate paid Bazaar listing shows **130 installs** at a listed **5,000 toman**, last updated in 1396. The useful lesson for a planner is about trust, not market size: test whether someone can get an alert on time and restore a saved item. Neither listing establishes how many people would pay for those features. [S10–S11]

## 3. Google Play: three different reasons to choose an app

### Business Calendar Pro — change a schedule, not just view it

**Observed:** 500K+ downloads for the classic Pro package, not its successor, Business Calendar 2. Users can drag an event to a different day, move or copy several events together, and reuse event templates. Existing calendars sync through Android. A free sibling lets users try the workflow; Pro is also available via Play Pass. [S6]

**Why it may have endured:** For someone rescheduling a week of appointments, selecting and moving the group removes repeated edits. That explains the appeal of the Pro tools, not 500K individual purchase decisions. One self-reported longtime payer complains their agenda widget no longer updates. That directly supports a narrower finding: a stale agenda undermined value for an actual buyer. **Test here:** let someone move a recurring reminder without recreating it. Measure time saved and incorrect date changes before expanding the calendar editor.

### DigiCal+ — show the paid difference on the home screen

**Observed:** 100K+ downloads for the Plus package. Its month widgets can show different calendars on the same phone; a year heat map exposes busy periods; custom snooze changes how an alert is handled. These are concrete changes to what a user sees or can do, not just a “Pro” badge. [S7–S8]

**What a buyer actually said:** One reviewer says usefulness at work led them to buy Plus, then describes pop-up reminders failing after a phone change. That supports work utility as *one purchase motive* and reminder reliability as a risk. It does **not** establish that widgets drove most sales; ad removal was also part of the offer and cannot differentiate this already ad-free app. **Test here:** show a working preview of a widget showing today’s tasks before investing in themes. Ask whether it replaces opening the app.

### Simple Notes Pro — capture the thought before it disappears

**Observed:** 100K+ downloads. Its listing describes tap-to-type notes, autosave, checklists, a resizable widget and no internet access. A reviewer praises capturing an idea before forgetting it and also says they use many apps from this developer. [S9]

**Why it may have spread:** Fast capture solves a problem at the instant it happens. The same review offers a rival explanation for reach: trust in the developer’s existing app suite. Neither proves willingness to pay for a notes tab inside a broader planner. **Test here:** compare a one-tap, autosaved note with navigating through the planner. Measure time to first saved note, then whether the person finds it again the next day.

## 4. What the opportunity is worth

**Model the founder’s offer, not the competitors’ download counts.** Each row describes the same cohort of 10,000 new installs, not recurring monthly revenue. Inputs are scenarios, not measured conversion benchmarks: one purchase per buyer; half buy one 29,000-toman unlock and half buy the 100,000-toman bundle; average sale **64,500 toman**. Assume a 75% effective payout after store deductions and a 2% refund rate by value. Replace both with actual settlements.

| Assumed conversion | Distinct buyers | Gross sales (toman) | Receipts before operating costs (toman) |
|---|---:|---:|---:|
| 0.3% | 30 | 1,935,000 | 1,422,225 |
| 1% | 100 | 6,450,000 | 4,740,750 |
| 3% | 300 | 19,350,000 | 14,222,250 |

**Calculation:** New installs × buyer conversion × average purchase × effective payout × (1 − refund rate). This is not profit. At the middle assumptions, receipts are **474 toman per new install** before support, development and acquisition. Reaching 10 million toman a month would take about **211 new buyers**, or **21,100 new installs each month**. With 100 buyers, an all-single-unlock mix yields 2.13 million toman; an all-bundle mix yields 7.35 million. The mix matters as much as the price tag.

**Store terms:** Myket says it subtracts VAT and transaction fees before applying the developer share (85% below one billion toman in annual sales; 70% above). The model’s 75% is an illustrative effective payout, not Myket’s stated rate. Check actual settlement by SKU and get Bazaar’s current terms separately. Do not stack the modeled haircut on top of the real deductions. [S12]

**Google Play stays separate:** At an illustrative US$4.99 price, 100 purchases yield US$499 gross, or about US$416 after an assumed 15% fee and 2% refunds. Iran is not listed for merchant registration in Google’s country table. Confirm lawful seller eligibility and access to payouts before counting any Play revenue. [S13]

**Market totals are context only:** Bazaar reported 5.5 million digital-content buyers and 46 million successful transactions in 1402. Myket reported 9,152 products with at least one successful in-app payment in 1403 (p. 32). Neither identifies buyers of productivity apps or one-time unlocks. Do not add the two stores’ install counts or use ratings, reviews, transactions or products as a proxy for unique purchasers. [S14–S15]

## 5. Investigation and launch tests

### How to investigate the “why”

1. **Verify the offer and chronology.** Record package, store, observation date, metric label, edition and payment model. Where possible, find when the standout feature launched and whether adoption rose afterward. A popular app may have added its most visible feature *after* becoming popular. Record competing explanations: age, featuring, distribution through a free sibling, audience from another app or store promotions.
2. **Look for the decision, not the star rating.** Sample positive and critical reviews in Persian and English. Keep each market and edition separate; record the accessible sample size and how it was selected. Code “I bought it because…”, “I kept using it because…” and “I stopped because…” separately. A shortlist of surfaced reviews is not a representative survey. Do not turn a store-generated AI review summary into buyer testimony.
3. **Seek stronger evidence.** Ask for anonymized store-console exports: first-time installs, distinct verified buyers, SKU, refunds, settlement and acquisition source by cohort. Obtain owner permission; no names, note text or personal calendar entries are needed. Compare similar lower-reach apps and look for the same features. For each claimed driver, report a source, supporting fact, rival explanation, confidence and what would change your conclusion.

### Three tests to recommend, in order

| Decision | Comparison | Primary measure and guardrail |
|---|---|---|
| Which promise leads to purchases? | Quick note capture vs. planning the day on a Persian calendar. Change the headline and lead screenshot; keep the brand, price and traffic source the same within each store. | 30-day net receipts per 1,000 listing visitors. Also report install rate and successful first workflow. |
| When should an upgrade appear? | Locked tool page vs. one complete free workflow before the offer; hold price and paid benefit constant. | 30-day net receipts per new install. Guardrails: first task completion, refunds and complaints. |
| Can users trust the reminder? | Current onboarding vs. permission guidance plus an optional, near-term test alert. | Share of participants confirming the alert on time; distinguish scheduled, posted and seen. Check after reboot and on common Android versions. |

**Decision rule:** Instrument reliability before testing acquisition. Ship a variant only if it improves the primary outcome without a material guardrail regression. Set the minimum useful lift, tolerable regression and sample size before launch. If traffic is too low, report counts and uncertainty; run interviews rather than declaring a winner. For occasional reminders, track whether due alerts arrive, not just daily opens.

**Return to the founder:** A one-page decision memo, a source-linked competitor evidence table, an editable scenario model per store and a 30-day test plan. End with **build now / test first / skip**, the biggest unresolved uncertainty and the single cheapest way to resolve it. If no comparable buyer counts can be verified, say so plainly.

## 6. Source register and verification trail

Snapshot prepared 29 November 2026. Listings, prices, reviews and merchant terms can change. Re-check them before making a pricing or launch decision. A store listing supports its displayed metric and advertised features; a quoted or paraphrased reviewer speaks only for that reviewer.

### Iranian comparisons

- **S1** · [Yek Negah — Cafe Bazaar](https://cafebazaar.ir/app/com.BalDroid.YekNegah): install metric, date-linked notes, repeat rules and free limits.
- **S2** · [Yek Negah — Myket](https://myket.ir/app/com.BalDroid.YekNegah): download metric and individual reviews. In particular, the review dated ۱۱ آبان ۱۴۰۵ describes dated notes and a subscription purchase.
- **S3** · [Tiklist — Cafe Bazaar](https://cafebazaar.ir/app/com.taxiapps.tiklist): local install metric; match package rather than translated name.
- **S4** · [Tiklist — Myket](https://myket.ir/app/com.taxiapps.tiklist): download metric; individual reviews on the five-item limit and backup restore.
- **S5** · [Tiklist — developer’s product page](https://www.taxiapps.org/download-app/tiklist): exact free limits, premium recurrence options and permanent, transferable license.
- **S10** · [Myket listing with user reports on alerts and recovery](https://myket.ir/app/com.birthdates.app): smaller independent app used for comparison.
- **S11** · [Cafe Bazaar listing for a paid reminder tool](https://cafebazaar.ir/app/elecomco.com.rememberapp): price, install count and last update.

### Google Play comparisons

- **S6** · [Business Calendar Pro — Google Play](https://play.google.com/store/apps/details?id=mikado.bizcalpro): classic Pro download band, premium editing features, Play Pass and individual reviews.
- **S7** · [DigiCal+ — Google Play](https://play.google.com/store/apps/details?id=com.digibites.calendarplus): Plus download band and buyer’s account of work use and reminder failure.
- **S8** · [DigiCal+ — developer’s feature comparison](https://digibites.nl/digical/plus): premium month widgets, calendar selection per widget and annual heat map.
- **S9** · [Simple Notes Pro — Google Play](https://play.google.com/store/apps/details?id=com.simplemobiletools.notes.pro): Pro download band, capture features and individual reviews.

### Economics and distribution

- **S12** · [Myket — developer share and worked examples](https://myket.ir/docs/publishing-guide/finance/developer-share/).
- **S13** · [Google Play Console — developer and merchant registration by location](https://support.google.com/googleplay/android-developer/answer/9306917?hl=en).
- **S14** · [Digiato — reporting on Cafe Bazaar’s 1402 annual figures](https://digiato.com/iran-technology-news/cafe-bazaar-1402-report).
- **S15** · [Myket — 1403 annual report, p. 32](https://myket.ir/myket-report-1403.pdf).

**Private inputs still needed:** intended release package, live product and entitlement configuration, per-store settlements and first-party funnel data. The APK is a separate input, not embedded in this brief.
