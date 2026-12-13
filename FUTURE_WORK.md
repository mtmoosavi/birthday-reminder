# Remaining work, plans, and ideas

Inventory compiled December 3, 2026 from the current working tree and project documents. This is a planning and handoff document, not proof that any item has been tested or completed. The working tree contains substantial uncommitted work; review it before creating a release candidate. Existing detailed documents remain the source for procedures, evidence, and historical decisions.

Status markers: **Open** = work or verification remains; **Blocked** = needs external access, equipment, or a decision; **Proposed** = an idea or experiment, not an approved commitment. A checked implementation is not the same as a verified release. Recheck account configuration and the actual candidate before treating historical observations as current.

## 1. Android release: highest priority

### December 13 implementation review

S1-A, S1-B, S2-A and S2-B have moved to Review in both release trackers. The first five issues in the December 5 log below have local fixes and browser or mock coverage. Keep their release checks open until verified on the candidate. See [test evidence and remaining device checks](docs/S1-S2.md).

### December 5 review log and product handoff

Reviewed the local working tree. Strict TypeScript checking and all 23 JavaScript tests passed during the review. These results cover the local snapshot. Physical-device delivery, signed checkout and live Drive recovery require separate evidence.

- [ ] Birthday saves, edits and deletes can appear successful when persistence fails. Exercise a quota failure, retain the draft and verify the durable record after relaunch. See `src/App.tsx` and `src/lib/settings.ts`.
- [ ] Reminder recovery can report success after scheduling zero enabled birthdays or suppressing a contact scheduling failure. Report partial restore in both languages, retain retry state and test permission recovery. See `src/lib/backup.ts`, `notifications.ts` and `people.ts` under `src/lib`.
- [ ] Reminder families allocate iOS pending slots independently. Exercise a near-term event competing with multiple years of birthday alerts and document shared prioritization.
- [ ] Android system Back and Escape lack a Settings-list return handler. Today & widget can open empty on non-Android builds without weather. Verify both languages, feature flags and the originating page.
- [ ] Settings displays version 1.0.0 while the package declares 1.1.0. Verify the installed candidate's version in both languages.
- [ ] Review found 95 modified or untracked entries. Select intended files and reproduce the candidate from a clean checkout.

The owner's latest build notes, proposed changes to the earlier navigation baseline, commercial options and ordered implementation tickets are in [the Sol handoff](docs/SOL_RELEASE_HANDOFF.md). These are planning decisions for review before implementation.

The current plan is to make the core birthday journey and recovery dependable before expanding the product. Keep Birthdays as the fresh-install start screen, Today as the overview, and the existing navigation. See [the detailed polish plan](docs/POLISH_PLAN.md), including its November 29 device and signed-candidate QA logs.

### Build and release candidates — R1

- [ ] **Open:** Review the uncommitted changes and include the intended app, native widget, resources, fonts, tests, and workflow files in the release checkout.
- [ ] **Blocked:** Configure the correct Myket and Bazaar billing public keys and required signing/publishing secrets in the release environment. Verify the keys embedded in the actual builds.
- [ ] **Open:** Run the signed CI workflow with publishing disabled. Require typecheck, production build, Node tests, and Android unit tests to pass; inspect the two separately named APKs for package, version, store flavor, and signing certificate.
- [ ] **Open:** Use the verified Myket APK for Myket and the Bazaar APK for manual Bazaar submission. Check that store-delivered signatures and OAuth registrations match. Never infer a passing CI run from existing local APKs.

### Birthdays and notifications — R2, P1, P3

- [ ] **Open:** On signed candidates, verify reminders at the intended date and time with the app closed and after reboot, including permission denial and recovery. Repeat on another supported Android version.
- [ ] **Open:** Verify on both store variants that editing replaces the old scheduled alarm and deleting cancels it, without disturbing other reminders. Verify a language change produces the correct notification language.
- [ ] **Open:** Test the complete first-birthday journey: invalid dates, editing while preserving notes and reminder choices, next-reminder preview, and cancelling deletion. Exercise Nowruz, Esfand 30 and offsets across year boundaries. The documented rule observes Esfand 30 on Esfand 29 in non-leap years.
- [ ] **Open:** Check physical swipes, tab reordering, TalkBack, Android font/display scaling, and Persian RTL and English LTR on the installed candidate. The November 29 debug run passed limited closed-app and reboot checks; signed-candidate evidence remains outstanding.

### Backup and restore — R3

- [ ] **Blocked:** Enable and configure Drive API, consent and actual test accounts in the appropriate Google Cloud project. Register the production package with every certificate used by store-delivered APKs. Confirm the project's quota and consent/publishing status. See [Drive setup](docs/DRIVE_BACKUP_SETUP.md).
- [ ] **Open:** On clean signed installations, restore a seeded birthday, reminder, and note attachment through manual JSON and encrypted Drive. Test Myket → Bazaar and Bazaar → Myket with the same Google account and recovery key. Verify purchase restoration separately: store purchases do not transfer between stores.
- [ ] **Open:** Test wrong account/key, corrupt or modified input, interrupted restore, insufficient storage, network loss and revoked or declined consent. Existing data and earlier good backups must survive failure; local reminders and manual backup must still work without Google access. Exercise the local safety-copy recovery path.
- [ ] **Open:** Test automatic backup scheduling, offline/retry behavior, metered transfers, overlapping devices, expired upload sessions, app restarts and reminder rebuilding. Validate memory/storage limits on a low-memory device. See [Drive release checks](docs/DRIVE_BACKUP_SETUP.md#release-checks) and [manual backup](docs/BACKUP.md).

### Purchases and access — R4

- [ ] **Blocked:** Confirm the Bazaar draft belongs to this app; configure the five products, prices, billing key, and test accounts. Reconfirm Myket products, billing key, and test access. Historical Myket dashboard observations are recorded in the polish plan.
- [ ] **Open:** On each signed store build, test purchase, cancellation, relaunch, clean reinstall and restore for individual pages and `full_version`. An unpaid cancellation must stay locked; individual purchases must not unlock unrelated pages; full-version ownership must unlock all four pages and its widget options.
- [ ] **Open:** Verify access-code entry, expiration and recovery after data clearing; explain same-store purchase restoration before switching stores. Securely back up the existing access-code signing key. See [billing details](docs/EXTRA_PAGES_BILLING.md).

### Today widget and interface — P2, P4

- [ ] **Open:** Complete the matched-width Today screenshot comparison and verify long titles, overlapping events, empty/busy days, and the Add event flow on the candidate. See [design QA](design-qa.md).
- [ ] **Open:** Follow the [widget device checklist](docs/ANDROID_WIDGET.md) on real launchers and both store variants: empty/populated days, resize and multiple instances, language and weather, paid sections, edits, completion, deletion and restore.
- [ ] **Open:** Observe actual midnight rollover with the app closed, reboot, time/time-zone changes, battery restrictions, Nowruz and Esfand 30. Record device, launcher, candidate and observed delay. Hold the widget from release if it shows the wrong day or stale private data after deletion.

### Settings verification

- [ ] **Open:** Verify the implemented category-based Settings flow against [the implementation brief](docs/SETTINGS_IMPLEMENTATION_PROMPT.md) and [project rules](AGENTS.md): five appropriate categories, canonical homes, no duplicate controls, conditional availability, and a quiet correct version footer.
- [ ] **Open:** Check Back and focus restoration, operation feedback and safe cancellation, feature flags, keyboard/screen-reader access, large text, light/dark themes, and both Persian and English. Verify the appearance/language summary and whether Today & widget should be hidden on unsupported configurations.

### Release copy, assets, and sign-off — R5, P5

- [ ] **Open:** Reconcile the Persian and English privacy policy, published Pages source, store listing, README, iOS guidance, and release notes with actual behavior. Cover offline reminders, optional online services, encrypted Drive snapshots, unencrypted manual exports, billing, widget visibility, and disconnect/delete behavior. Older documents can contain stale claims; check the published policy before submission.
- [ ] **Open:** Update version/build instructions and changelog for the actual candidate. Verify the store icon, cover, metadata, age rating, developer-account requirements, and real candidate screenshots using fictional data. Replace or clearly exclude placeholders.
- [ ] **Open:** Test a clean install and an upgrade from the last released version with seeded data. Log tester, date/time zone, variant, version, APK hash, device/OS, expected and observed results.
- [ ] **Open:** Make a release decision only after the documented blockers are addressed. Do not ship known incorrect/missed reminders, restore data loss, incorrect paid unlocks, mismatched APKs, or misleading privacy copy. If an optional feature cannot be verified, explicitly remove it from the candidate and listing and retest. Follow [publishing checklist](docs/PUBLISHING_CHECKLIST.md) and [automation](docs/PUBLISHING_AUTOMATION.md).

## 2. After Android sign-off

- [ ] **Open:** Triage store feedback about missed reminders, backups, restores, and purchases; assign owners before resuming feature expansion.
- [ ] **Open:** Treat iOS as a separate milestone: establish signing and build access, produce a signed build, test notification permissions and platform limits on a physical iPhone, verify restore, and run a TestFlight smoke test before promising availability. Review and correct older claims in [iOS guidance](docs/IOS.md).
- [ ] **Open:** Measure Drive reliability and capacity during rollout: backup/restore failures and retries, latency, backlog, quota and egress, using privacy-preserving diagnostics. Test interruption and recovery scenarios; start with a controlled rollout and review limits before scaling. Recheck provider terms and project quotas when making decisions. See [capacity plan](docs/DRIVE_BACKUP_CAPACITY.md) and [simulation](docs/DRIVE_BACKUP_SIMULATION_RESULTS.md).
- [ ] **Open:** When adding reminder types, choose one canonical settings home, store inheritance explicitly, preserve legacy/restored schedules, and use a shared scheduling owner. See [reminder defaults](docs/REMINDER_DEFAULTS.md).
- [ ] **Open:** Keep the existing full-version promise: future paid pages and upgrades must unlock for existing full-version purchasers. Review pricing against actual store settlements and inflation; the proposed 299,000-toman full-version target is a future decision, not a current regular price or approved discount. See [price history](docs/EXTRA_PAGES_BILLING.md).

## 3. Undeveloped ideas and product experiments

These are proposals to evaluate, not release commitments. Existing Notes, Tasks, Habits, Lists, Today, widget, billing, and Drive implementations should not be mistaken for undeveloped ideas; their outstanding work is verification and polish above.

- [ ] **Proposed — Memories:** A private journal for moments with loved ones, dates, and optional photos. It is explicitly awaiting approval and is not approved for implementation. Decide its scope, privacy/storage and backup implications, and whether it fits the paid/full-version promise. Source: [page ideas](docs/PAGE_IDEAS.md).
- [ ] **Proposed — faster note capture:** Compare a one-tap, autosaved note experience with navigating through the planner; measure time to first saved note and whether users can find it the next day. Establish whether this changes behavior before committing to a new workflow. Source: [planner research](android-planner-research-brief.md).
- [ ] **Proposed — listing promise experiment:** Compare quick-note capture against Persian-calendar day planning as the lead headline and screenshot, holding price and traffic source comparable within each store. Measure 30-day net receipts per 1,000 listing visitors, with installation and first-workflow completion as guardrails.
- [ ] **Proposed — upgrade timing experiment:** Compare a locked tool page with one complete free workflow before an offer, keeping price and paid benefit constant. Measure 30-day net receipts per new install alongside completion, refunds and complaints.
- [ ] **Proposed — reminder trust experiment:** Compare current onboarding with permission guidance and an optional near-term test alert. Measure alerts scheduled, posted and actually seen on time, including after reboot and across Android versions.
- [ ] **Proposed — product research:** Obtain permission for anonymized store cohort and settlement data; investigate Persian and English reviews, competitor timelines and alternative explanations. Set sample size, useful lift and guardrails before testing. The research brief's older illustrative prices and conversion scenarios are assumptions, not the current pricing decision or verified forecasts.

## Source map and maintenance

- [Polish and release plan](docs/POLISH_PLAN.md): original R1–R5/P1–P5 owners, acceptance criteria, candidate hashes, and dated QA evidence.
- [Widget](docs/ANDROID_WIDGET.md), [Drive setup](docs/DRIVE_BACKUP_SETUP.md), [backup](docs/BACKUP.md), [billing](docs/EXTRA_PAGES_BILLING.md), and [iOS](docs/IOS.md): feature-specific details and test procedures.
- [Settings brief](docs/SETTINGS_IMPLEMENTATION_PROMPT.md), [reminder defaults](docs/REMINDER_DEFAULTS.md), [design QA](design-qa.md), [page ideas](docs/PAGE_IDEAS.md), and [planner research](android-planner-research-brief.md): product decisions and proposed experiments.

Update this inventory when evidence or a decision changes. Record the date, build and evidence in the detailed source document, then update the relevant checkbox here. Some source documents describe different points in time; resolve contradictions against the current code and a tested candidate instead of assuming the oldest or newest statement is authoritative.
