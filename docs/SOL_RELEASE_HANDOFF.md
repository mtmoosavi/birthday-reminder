# روزنشان · Product and Android release handoff

**Persian launch name approved December 6.** Use «روزنشان | برنامه‌ریز روزانه و پیگیری عادت» in Bazaar and Myket and «روزنشان» as the short brand name. The owner intends habit tracking to ship at launch. Choose a separate name if a Google Play edition is pursued. [Persian store listing](STORE_LISTING.md)

**Decision requested from the owner before the navigation and offer rollout:** adopt three destinations, retain a useful free widget, and lead the store with one lifetime upgrade. These are recommendations. The current build and both storefronts keep their existing contracts until a candidate passes the gates below. The release can ship the reliability and Back fixes independently if the larger redesign needs another beta.

## Project coordination

The owner provides product direction and build feedback. The project lead maintains release scope, sequencing and handoffs. For each update, match it to an existing task ID or create a scoped ticket with acceptance criteria, dependencies, affected files and a credit-conscious model/effort recommendation. Record decisions in the relevant project document. Update the [live release sheet](https://docs.google.com/spreadsheets/d/13KcQ0hxvS75ixycra1vbiPTYnVN4DfvEs27YixvSaOA/edit) and [local workbook](RELEASE_TASKS.xlsx) by task ID. Check for newer edits in both copies first and flag any sync gap.

Record what was reported and what was verified. Link the build, screenshot, test or owner sign-off supporting a status change. Surface the next actionable task, its owner and any decision that affects scope, price or release timing. Publishing remains an owner decision.

## What the owner saw in the latest build

- Opening Settings from a distant tab sweeps across intervening pages. Use the familiar Notes/List detail entrance, including its return motion.
- Too many top-level icons. Bring birthdays, calls, visits and reminders together. Distinguish reminders for myself from reminders involving someone else.
- Bring prayer, habits, daily work and rest into one day plan. Use actual city-specific Azan times as anchors, support switching Iranian cities, allow hiding the prayer blocks, and allow a different routine each day.
- Android Back and the system edge gesture must work throughout. Keep the overall look. Give feedback more character and make inconsistent screens look like members of the same app.
- Decide what Today and the widget earn their space by showing, and whether the whole widget should require payment.

## Navigation and ownership

Keep the floating bar, visual treatment, header shortcuts and reorder gesture. Prototype three labeled destinations. Preserve Birthdays as the fresh-install entry inside Reminders. Map the first existing preferred tab to its new parent on upgrade, deduplicate parent order and keep existing data IDs. This changes the destinations intentionally. Validate the names in Persian first.

| Destination | What goes here | Example journey |
| --- | --- | --- |
| یادآورها · Reminders | Birthdays, calls, visits and one-off personal reminders. One list with همه / برای خودم / برای دیگران. Use a type selector for birthday, check-in or personal reminder. Person is optional except for person-specific kinds. | Add «تماس با مامان» from People, select weekly, then see its due occurrence in Today. A birthday opens its existing Jalali editor with its own reminder overrides. |
| امروز · Today | The current day's readout, one quick Add action, direct links to source records. | Tapping the next event opens the event. Back returns to the same Today position. |
| برنامه روزانه · Daily plan | Day view plus calendar date picker. Prayer anchors, tasks and habits appear in time order. Keep prayer history and قضا one tap from a prayer block or the plan menu even when blocks are hidden. Put Notes and Lists together in a دفترچه / Notebook collection reached from the plan header. | Choose Friday, place rest after noon prayer, open the shopping list via Notebook and return to Friday. |

Classify by the purpose of the action. “Take my medicine” is personal. “Call Dad” is about another person even though I make the call. A task with a due alert stays editable in the plan. Its reminder or Today row opens that same record. Avoid duplicate alerts, phantom tasks and forced contact creation. Calendar month view remains reachable from the plan date header. Keep the store reachable from its existing Settings control and from locked feature previews. Redirect old tabs, widget links and notification taps to the matching detail, including existing paid notes, lists, tasks and habits.

## Free and paid offer

| Free for everyone | Full version, one-time |
| --- | --- |
| Unlimited birthdays, contact check-ins, personal reminders, calendar events, reminder delivery, Persian/English, themes, manual export and recovery. City selection, prayer times and tracking, a basic daily plan, and one-date edits. Today plus a compact Android widget with the date and next item. | Existing Notes, Tasks, Habits and Lists capabilities, including their historical data. Reusable weekday templates and routine sets, advanced habit insights, and a configurable widget with additional sections and title controls. |

Keep any currently free backup path free. Give basic planning enough depth to finish a real day offline. Lead with Full when a user tries to reuse a routine or customize the widget. Show an example with sample data and the exact one-time store price before checkout. Keep routine creation distinct from a paid task checklist or habit history. A free user must be able to put “rest after noon prayer” in today's plan.

**Widget recommendation:** keep the compact version free. It demonstrates the app’s main benefit every time the phone opens. The owner’s paid-only option makes sense if widget customization is the primary purchase reason. It also removes an existing free surface and leaves new users unable to judge the benefit. Test the two offers with mock store cards before changing entitlement. For a paid-only experiment, protect prior free installations and settle how that access survives reinstalls before rollout.

Keep recognizing all five store IDs and signed codes. Individual purchases unlock their capabilities wherever the UI moves. An existing Habits owner keeps insights. Existing Full owners get new paid capabilities under the documented future-upgrades promise. Keep all prior content exportable. Test owners offline, after updating, and after reinstalling through the same store. Explain that store purchase restoration is store-specific. Avoid implying a page purchase credits the bundle unless the checkout supports it.

Use the documented 59,000 toman individual and 179,000 toman Full as the launch baseline pending panel verification. Show the localized price returned by the installed store. Confirm rial/toman conversion on both receipts. Before raising prices, compare observed upgrade intent, successful checks, refunds and support load by store. Calculate net proceeds per Full sale from the panel payout after deductions; divide monthly support, infrastructure and maintenance costs by that amount for break-even sales. No sales forecast is established. Use store aggregates and consented pilot interviews; no personal reminder contents are needed. [Existing pricing and entitlements](EXTRA_PAGES_BILLING.md)

## Today and widget content contract

| Surface | Order and behavior |
| --- | --- |
| Today header | Jalali date and existing dial, readable without interpreting the markers. City alongside the next prayer time when enabled. Weather stays secondary and follows its existing opt-in. |
| Next | Earliest unfinished timed item, including a prayer anchor if shown. Group equal times with every title accessible. Show “now” at the scheduled minute. Keep overdue tasks in a separate actionable row so yesterday’s task cannot displace the next appointment. |
| Rest of day | All-day birthdays and check-ins in a compact group; chronological agenda for events, prayer and routine blocks; unscheduled tasks in a collapsible section. Show one occurrence once within the agenda. Hide empty sections. A quiet day shows its date and one Add action. |
| Small widget | Date, next time and one short label; a tie shows a count. If nothing is timed, show a birthday or due check-in, then an empty-day message. Tap opens that record or Today for a group. |
| Expanded widget | Add subsequent agenda rows as space permits. Full owners choose additional sections. Keep private titles optional, notes off by default and bodies/phone numbers out of snapshots. No purchase banner on the launcher. |

Use one occurrence model for Today, the widget and planner previews. Test time ties, overnight blocks, completed items, first run, midnight while closed, city/time-zone changes, restore, revoked entitlement and stale snapshots. Include portrait, small launcher slots, 200% text, RTL and LTR. Widget refresh can be delayed; use absolute times and suppress expired relative claims. Widget reads and displays a snapshot; schedule alarms in the app's reminder system.

## Prayer anchors and daily routines

1. Bundle a versioned Iranian city index with stable IDs, province, coordinates, source attribution and search aliases. Normalize ی/ي and ک/ك, disambiguate duplicate city names by province, and offer manual selection offline. City used for prayer is an explicit choice; changing weather city or device time zone must not silently change it. Use the chosen city's civil date in Asia/Tehran. Start without guessed times until a city is chosen.
2. Evaluate a local calculation engine against dated timetables from the Calendar Center of the University of Tehran or another identified Iranian authority. Record reference source, city, coordinates, civil date, method, rounding and actual discrepancy for dawn, noon and maghrib. Compare Tehran, Mashhad and a western city across Nowruz, summer and winter. Require agreement to the published minute or a documented, approved rounding difference before enabling the times in a release. The city directory alone is insufficient evidence of prayer-time accuracy. A bundled, permitted timetable with explicit coverage dates is an alternative if calculation fails comparison.
3. Model **اذان صبح، اذان ظهر، اذان مغرب** as fixed time anchors. Preserve the five existing prayer completion records and قضا history independently. Sunrise and sunset, when shown, have their own labels. Let a user place a meal, rest, work or habit at a clock time or an offset such as «۲۰ دقیقه بعد از اذان ظهر». City/date changes recalculate relative items and future alarms; wall-clock appointments and history keep their intended values. Prayer display and audible notifications are independent choices, with sound opt-in.
4. Resolve weekday template → single-date override → dated occurrences. Offer «فقط همین روز» and «همهٔ جمعه‌ها» with a preview of affected future days. Support different Saturday–Friday patterns, exceptions, skipped days and undo. An overlap shows both blocks and flags the conflict for editing. Hiding prayer rows preserves relative blocks and stored prayer history. A date exception survives editing a template; past completions stay on their original dates.
5. Canonical controls: city and app-wide prayer visibility in Settings → Today & widget, with a shortcut from the planner pointing to that same control. Sound and reminder defaults in Reminders & notifications. The date/template editor stays in Daily plan, and individual alarm overrides stay with the item. Verify category availability and back paths in both languages.

Engineering references to evaluate for coverage, licensing and size before bundling: [Iranian city coordinates and province IDs](https://github.com/tafakoritech/Provinces-and-Cities-of-Iran-Dataset), [Persian Calendar prayer-time library](https://github.com/persian-calendar/praytimes). The library is a candidate, and timetable comparison remains outstanding.

## Motion and visual finish

**B1 · Logo concept board (Ready, Terra Medium + ImageGen).** Start from the approved short name روزنشان. Compare a custom Persian ز whose dot marks today, a seven-day ring with one filled day, and a stamped day on a calendar leaf. Use one board, identical square canvases, pomegranate and ivory, one-color silhouettes and 32 px previews. Show the exact Persian name separately beneath each mark. Inspect the existing روزآویز candle artwork as historical context. After the owner picks a mark, draw it as editable vectors, typeset the Persian wordmark and test adaptive masks, monochrome and light/dark. Keep the store subtitle in listing copy. Allow B1 to proceed alongside the Today prototype.

Use the existing Notes/List detail opening as the reference capture. In AppShell, Settings currently resets the animated pager margin and reorders the first pane. Open it on a detail layer over the active tab, leave the pager offset alone and reverse the motion on return. Preserve scroll, draft and originating focus. Give dialogs, editors and Settings categories one shared Back order: top dialog → editor → category → Settings list → originating screen. Match the visible Back button, Escape, Android system button and Android edge gesture. At the navigation root use platform behavior. Reserve screen-edge gestures for system Back; ordinary horizontal swipes may still change tabs.

Capture matched-width before/after frames for Birthdays, Today, Plan, Settings and an editor. Align header baselines, leading/trailing icons, card padding, text weights, corner radii and destructive actions. Keep the existing Persian typography and color palette. Reserve the strongest accent for the next action. Remove repeated gradients, shadows, emoji or ornamental copy where they compete with a date or task. Use Persian editorial examples from actual daily life and check the English equivalents.

Motion targets for the prototype: detail enter/return 180–220 ms, checkbox completion 100–140 ms, subtle progress fill for a completed block, one restrained celebration for a birthday. Commit the saved state before celebrating. Interrupt animations on repeated taps, allow system reduced motion to show instant state changes, and compare on a lower-end Android device. A frame recording from the last tab must show zero intermediate tabs when opening Settings.

Screenshot references: [Hallmark](https://github.com/Nutlope/hallmark) is a design critique skill. Use its prompts to inspect hierarchy and repetitive styling against existing app captures. [Theatre.js](https://github.com/theatre-js/theatre) is a web motion editor. It can prototype a dial or celebration in isolation. Use existing CSS transitions for shipping navigation unless a prototype demonstrates a specific need. Neither dependency is required for these tickets.

## V0 · Visual mockup generation before screen implementation

**Owner decision · V0-C complete.** Use the agenda-first [روزنشان board](../visual-review/20-agenda-first-roozneshan.png) as the composition reference for V0-D. The three destinations are Reminders, Today and Daily plan. Keep the existing floating bar's silhouette, spacing, elevation and selection treatment from `src/components/NavigationBar.tsx`. Use the generated board's destination icons in that bar. Reuse the older navigation icons for corresponding items on the enlarged clock. Include a labeled icon mapping on the design board; unmatched item types keep an appropriate distinct glyph. The composition approval leaves offer/pricing decisions in D1 open.

**Today clock.** Start compact. Pull down on the clock to enlarge it continuously and push the content below it down in normal layout. Drag up to return to its normal size. Keep the floating bar anchored, agenda scrolling outside the dial and Android edge Back usable. Draw compact, mid-drag and expanded states at the same viewport with one common reference row to demonstrate displacement. Use [the existing storyboard](../visual-review/21-draggable-clock-storyboard.png). Include a labeled expand/collapse alternative and reduced-motion behavior. This gesture belongs to Today; launcher widgets respond to resizing.

**Themes.** Carry forward classic light, classic dark and the owner's custom visual direction, using [the current-theme reference](../visual-review/23-draggable-clock-current-theme.png). The shipped theme registry also declares Garden and Twilight. Preserve both IDs and existing selections; the exact mapping of the owner's reference to a runtime theme has not been established. For Figcraft, define shared semantic roles for surface, text, accent, dial marks, icon states, reward and completion. Bind component variants to these roles. Document their mapping to app styles and Android widget colors. V0-D shows the same frame across themes; V0-E demonstrates adding a sample palette by editing theme values once and refreshing existing components. Keep `src/lib/theme.ts`, `src/index.css` and `scripts/themes.test.mjs` as implementation references. Verify legacy selection, restore and contrast after implementation.

**V0-D first proof.** Produce one comparison sheet with the three clock positions, the approved navigation treatment, and theme swatches before expanding to the other screens and widget sizes below. Correct fixture labels and time using the [V0-B review notes](../visual-review/19-agenda-first-review.md).

**Dial alignment correction for V0-D and V0-E.** Boards [26](../visual-review/26-faint-hands-dark.png) and [27](../visual-review/27-faint-hands-current-theme.png) put the faint hands' pivot above the middle of the face and the next-task block below it. Use the center of the circular rim as the shared anchor, excluding external agenda labels and icons. Both hands rotate about that exact point. Center the next-task caption, title and time as one foreground block horizontally and vertically over the faint hands. Center-align its individual lines, including a wrapped title. In Figcraft use a common dial frame and center constraints. Check with horizontal and vertical center guides throughout resizing in all themes, RTL and LTR; the compact clock without an in-dial label needs only the pivot check.

**Design brief for Terra, medium effort.** Use the existing captures in `visual-review/`, typography in `src/index.css`, current floating bar and Today dial as references. Produce two comparable illustrated concept boards. Each shows Today and the maximum widget with the same fictional Persian day and the same data. Direction A keeps the dial prominent. Direction B makes the next action and timeline prominent and uses a compact dial. Match viewport, type size and number of items. Pair each generated visual with typeset, editable Persian labels so incorrect generated lettering cannot influence approval. Start with these two boards; expand only the chosen direction. Keep the existing Figcraft project available for the later design handoff.

**Shared fixture.** At ۱۱:۴۵ show «تولد سارا» as all-day, «تماس با مامان» at ۱۲:۰۰, a noon prayer anchor at ۱۲:۱۰ and «استراحت» twenty minutes later. Include one finished task and two items at the same time further down. These are illustrative times. Use the same IDs, order and completion state on every surface.

**ImageGen prompt for both directions:** Show weather enabled with the same illustrative Tehran conditions in both boards. On Today, place a small sun icon, «تهران» and «۱۲°C» beside the date or dial. In the maximum widget place the same readout in the date header, leaving the agenda and action rows intact. Wide and medium widgets use the icon and temperature when the header fits. The compact widget prioritizes date and next item and omits weather. For the chosen direction, show one weather-off example with the header space reclaimed.

| Surface and example bounds | Placement and information | Interaction to demonstrate |
| --- | --- | --- |
| Today phone screen, 360 dp wide | Jalali date and Settings in header, dial and next item above fold, all-day row, chronological agenda, one Add and existing floating navigation. Weather has lower priority than the next action. | Complete an item and see what moves up. Open an item and return to the same scroll position. |
| Compact widget, 180 × 110 dp | Date above next time and short title. Fallback to all-day item, then empty-day copy. | Open the shown item or Today. |
| Wide and short, 360 × 110 dp | Next item at leading edge, upcoming prayer or birthday at trailing edge. Deduplicate when prayer is next. | Each target opens its own context. |
| Medium, 280 × 220 dp | Date and next item first, then as many subsequent timed and all-day rows as legibly fit. | Tap a row to inspect. Show overflow count when rows are omitted. |
| Maximum concept, 360 × 320 dp and taller | Fixed date and next item, scrollable day's work, visible completion controls beside actionable rows, discreet Add. All-day birthdays and Azan times keep informational styling. | Read and scroll today's agenda, mark a task done, log one habit unit or record a prayer, then undo, all on the launcher. Creation opens the correct app editor. |

Use **available width and height** to choose layouts. These are test canvases and launchers can provide other dimensions. At large font sizes drop weather and secondary rows before reducing type or tap targets. Show private-title, prayer-hidden, empty, all-finished and stale-data states. Demonstrate a failed write restoring the previous state with readable feedback. Preserve the controls' position long enough to undo. An already-complete occurrence or repeated delivery of one tap must not count twice. Keep countable habits distinct from done/not-done tasks. The max design assumes Full access for evaluation; keep the purchase policy separately decidable.

**After the owner selects a direction:** generate the remaining size boards and representative Reminders, Daily plan, Notebook, editor and Settings frames. Include one sheet covering remaining screen types and their matching components. Document typography, spacing, color roles, surfaces, icon weights, row anatomy, header/action placement, light/dark and motion/reduced-motion pairs. Test the chosen composition in Persian RTL and English LTR, narrow phone width and enlarged text. Use the same named components across boards. Record the approved frames, placement rules, rejected alternative and interaction states.

**Figcraft after visual approval:** carry the chosen boards and tokens into an editable copy of `birthday-reminder-ui.figcraft`. Build reusable components, responsive variants and a clickable Today/max-widget prototype. Verify that completing and undoing work stay on the simulated launcher, while Add enters the editor. Deliver editable frames and exports at their actual sizes. Native sign-off still requires a real launcher. Android supports vertical collection scrolling and widget actions; Android 12 adds compound buttons. Provide explicit tap actions for older supported devices. The current widget reads a snapshot and opens the app on root tap. S6 must add durable native actions and reconcile them with app storage, including offline, process death, restore and multiple widget instances. [Android widget overview](https://developer.android.com/develop/ui/views/appwidgets/overview)

## Progress, achievements and visual rewards

Owner priority for the design pass and release plan. Give every successful log a visible response. Keep the underlying history, basic streaks and earned milestones free for activities a user can access. Today gets one compact seven-day strip below Next; tapping it opens «روند من» with dated activity, current/best streaks and earned milestones. Habit-specific streaks stay in habit details. Keep the three-destination navigation.

| Moment | Today and item details | Maximum widget |
| --- | --- | --- |
| Log one unit | Increment the actual count, e.g. «۳ از ۸ لیوان». Fill one segment with a short ripple. A task gets a drawn check and an Undo action. | Update the count or check in place and keep Undo reachable. |
| Meet a target or finish a routine | Close the progress ring and briefly show the completed activity by name. For prayer, use a quiet, private «ثبت شد» acknowledgement. | Show the completed row and refreshed daily total. |
| Earn a milestone | First completed routine opens the first petal of a pomegranate blossom. Seven active days in a row completes a blossom with «۷ روز پیاپی». Keep the earned illustration and date in progress history. | A small static milestone mark works across launchers. Save the richer animation for the app, once per milestone. |

**Counting rules proposed for the first release.** One intentional saved action qualifies a local day for the overall streak: logging water, completing a task or routine, recording a prayer, or marking a check-in done. Opening the app or receiving an alarm does not qualify. Eight water logs count as one active day; the water habit earns its own successful day only when its target is reached. A scheduled Friday routine measures consecutive eligible Fridays. An unfinished current day preserves yesterday’s run until day-end. One missed eligible day breaks the current run; the best run and earlier activity stay visible. Keep prayer details private on the launcher unless explicitly enabled.

Store the effective local date, activity/occurrence identity, amount and a stable action ID with each committed entry. Reconcile app and widget actions, undo, retries and restore before deriving awards. Undoing the last qualifying log removes that day's credit; undoing an increment leaves other valid logs intact. Re-earning the same milestone after undo must not replay the full celebration repeatedly. Preserve existing dated habit counts, identify imported history, and avoid manufacturing completion dates for legacy tasks with only a done flag. Snapshot targets and schedule changes prospectively so editing next week's routine preserves past awards. Backups must include the records needed to reproduce progress after reinstall.

**Design and acceptance.** Extend the chosen AI visual target with four matched frames: a normal log, a goal reached, a seven-day milestone, and widget completion with Undo. Verify light/dark, Persian RTL/English LTR, enlarged text and system reduced motion. Pair color changes with text or shapes and a concise screen-reader announcement. Put an optional celebrations toggle in Appearance & language. Verify midnight, skipped weekdays, target edits, duplicate taps, failed writes and backup round-trips. A failed save retains the previous count and gives recovery feedback. Terra Medium owns the visual states and Figcraft prototype. Sol High owns history, streak rules and consistency alongside S5 and S6.

## Credit-conscious task assignments

| Work | Model | Effort |
| --- | --- | --- |
| V0 two comparable concept boards, chosen screens and size variants | Terra | Medium |
| Approved Figcraft component layout and clickable interaction prototype | Terra | Medium |
| S1 durable saves, partial restore and shared reminder capacity | Sol | High |
| S2 app-level Back, gestures, origin and focus restoration | Sol | Medium |
| S2 transition polish, footer, translations and screenshot comparison | Terra | Low |
| S3 legacy routes, order, paid access and upgrade migration | Sol | High |
| S4 city picker and dated timetable fixture collection | Terra | Medium |
| S4 calculation integration and investigation of time discrepancies | Sol | High |
| S5 templates, date exceptions, alarms and backup round-trip | Sol | High |
| S6 Today layout and read-only widget variants from approved frames | Terra | Medium |
| S6 closed-app widget writes, undo and cross-instance consistency | Sol | High |
| S7 listing drafts, visual QA and release evidence organization | Terra | Low |
| S7 purchase/restore, build-flavor and signed-candidate diagnosis | Sol | High |

## Sol implementation queue

| Ticket | Deliverable and dependency | Done when |
| --- | --- | --- |
| S1 · Trust | Make persistence and reminder-restore results truthful. Start from the December 5 review log. Coordinate capacity across reminder families, with iOS coverage separately tracked from Android release. | Simulated quota failure preserves draft and persisted state. Denied permission yields translated partial restore and retry. Granting permission schedules once. Near-term mixed reminders win capacity over distant birthdays. |
| S2 · Navigation foundation | Fix Settings transition and introduce consistent Back ownership on existing screens. Can run independently of the three-tab decision. | From the last tab open Settings, category and detail, then unwind by system Back, edge swipe, Escape and header. Origin, focus and scroll are restored. Verify reduced motion, drafts and RTL/LTR. |
| S3 · Three-destination prototype | Incorporate owner feedback before migrating routes. Map all legacy entries, tab order and entitlements. | Free and paid pilot users can add a birthday, schedule a call, find a list and edit Friday’s routine without coaching. Existing records, purchases, alarm IDs and links survive an upgrade fixture. |
| S4 · City and Azan evidence | Build offline city selection and timetable comparison before adopting prayer times. | Produce the reference matrix above, test ambiguous names and no-city state, and reopen offline. Enable release display only after discrepancies are resolved. |
| S5 · Daily plan | After S4, add prayer-relative blocks, one-date overrides, templates and access to existing tracking. Version the backup and restore path for new records and choices. | Changing city moves relative blocks once, preserves fixed events and history, and cancels obsolete alerts. Friday exception and hidden prayer rows survive relaunch and backup round-trip. |
| S6 · Today and widget | After occurrence rules and offer choice, project one tested agenda into both surfaces. | Match the content contract for empty, busy and tied schedules. Verify privacy, launcher resize, closed-app rollover and deep links on device. |
| S7 · Offer, polish and store candidate | Validate entitlements after S3, then finish visual QA and the signed builds for whichever features passed. | Each store candidate passes the checklist below. Record version, commit, certificate, device, locale, account type and evidence per result. |

**Release decision.** Build reproducibly from a reviewed clean commit with publishing disabled. Verify package, version footer, signing certificate and flavor for each APK. Use real store test accounts on each matching candidate for purchase, cancel, offline relaunch, reinstall and same-store restore. Verify individual and Full owners after upgrade. Test closed-app and rebooted alarms, denied permission recovery, export/restore and launcher behavior on physical Android. Use accurate Persian store screenshots and descriptions, a privacy policy covering optional network features, a support contact and clear purchase recovery instructions. Reconcile older “completely offline” listing/checklist language with optional weather, Drive and billing. Keep unverified new features out of listing claims. Stage a small rollout if the relevant panel supports it, monitor crashes, lost-data reports and failed purchases, and retain a signed forward-fix path. Panel configuration, timetable verification, physical QA, publication and pricing experiments are future work. [Publishing checklist](PUBLISHING_CHECKLIST.md) · [Billing](EXTRA_PAGES_BILLING.md) · [Widget checks](ANDROID_WIDGET.md) · [Existing release backlog](../FUTURE_WORK.md)
