# V0-D design review package

The current consistent ornamental artwork revision is in [the dark gallery](ornamental-pages.html) and [the light gallery](ornamental-light.html), with [its master-asset handoff](ORNAMENTAL-THEME-HANDOFF.md). This supersedes the palette-only Tilework interpretation below for the requested architectural theme.

## Tilework theme and scrollbar preference

Owner requested an additional theme inspired by the supplied Iranian Islamic architecture photographs. `kashikari` / «کاشی‌کاری» / “Tilework” uses cobalt #1746a2, turquoise #0f766e, warm plaster #faf6eb, and fine brass #b39753 edges with restrained geometric lines. It is a new selectable light theme, alongside all existing IDs; it does not replace the unresolved custom reference. Canonical home: Settings → Appearance & language → theme picker, in both languages. No duplicate control was added. [Clock preview](33-v0-d-tilework.png) · [Widget preview](34-v0-d-tilework-widgets.png). The editable boards have a Tilework link that retains the selected board.

Visible scrollbar tracks and thumbs are hidden globally in app CSS and review CSS. Overflow and scrolling remain enabled, including touch, wheel and keyboard. This preference applies across categories and menus without a new Settings toggle. Headless renders confirm the review tracks are absent; physical-device touch checks remain for the native build. Theme backup/reload and accent contrast tests include the new ID; TypeScript also passes. Native widget color resources still need implementation.

## Visual polish revision

The earlier exports were layout studies and did not meet the approved reference's visual finish. The current revision applies a shared visual layer from `v0-d-polish.css`: refined rose/ivory surfaces, stronger Vazirmatn hierarchy, coordinated outline icons, detailed clock ticks and cardinal numerals, event markers, centered faint hands, weekly progress, and a distinct next-call icon surface. The accepted compact header alignment is retained. The agenda has its own scrolling area below the dial and clearance above the anchored floating bar. This revision is ready for comparison with the reference; visual approval is still the owner's decision.

Regeneration order: `node scripts/generate-v0-d.mjs`, then `node scripts/polish-v0-d.mjs`. The polish script refreshes both editable HTML artifacts. Keep `v0-d-polish.css` beside them. PNG exports must be refreshed after changes.

The owner accepted the compact header correction: date, small clock and weather share one row. The agenda-first composition is the selected direction; the prominent fixed dial alternative is rejected for the default state. The expanded dial remains available through Today expansion. Remaining boards are ready for visual review; they are not newly approved by the owner.

## Review artifacts

- [Clock positions and palettes](28-v0-d-first-proof.png), editable in [the first proof](v0-d-proof.html).
- [Widget sizes](29-v0-d-widgets.png).
- [Screen families](30-v0-d-screens.png): Reminders, Daily plan, Notebook, item editor, Settings list and category.
- [States and rewards](31-v0-d-states.png): privacy, hidden prayer, weather off, empty, finished, stale, failed save, normal log, target reached, seven-day milestone.
- [English and large text](32-v0-d-access.png): mirrored English header and Settings; 320px Persian layouts with explicitly enlarged content text.
- [Editable board index](v0-d-boards.html). Links across its top select each board. Widget controls demonstrate local changes; reload resets the fixture.

Regenerate the HTML with `node scripts/generate-v0-d.mjs`. Text and CSS remain editable. PNGs are captured separately with headless Chrome at 1600px width; they are review sheets, not launcher screenshots. Widget boxes themselves use the specified CSS pixel bounds as the dp design coordinate system.

## Component rules

| Component | Placement and variants |
| --- | --- |
| TodayHeader | Brand and Settings above one row of date, compact dial and weather. Weather yields first at large text. English mirrors content direction. |
| DialFrame | Rim center is the pivot and text-block anchor. Compact has no next-item text. Mid and expanded growth displace subsequent content in normal flow. Do not include external labels in center calculations. |
| FloatingNavigation | Existing pill, 3px padding, 44px circular targets, elevation and active gradient. Bell / calendar / list match the approved destination mapping. Root screens select their own destination; detail screens use Back. |
| NextItem | Strongest surface emphasis. One occurrence appears once in the agenda; the in-dial label is a summary of this same occurrence. Equal-time agenda entries retain individual titles. |
| AgendaRow | Time and title aligned at opposite ends; separate rows for ties. Informational birthday and Azan rows have no done control. Action rows retain a minimum 44px action area. |
| WidgetFrame | Fixed date and next item; maximum sizes scroll their body. Compact drops weather. Medium shows overflow count. Never shrink type to force more rows. |
| ProgressFeedback | A named count change, target reached, or milestone plus earned date. Color is paired with text/check shapes. The blossom glyph is a placement placeholder for the eventual editable pomegranate illustration. |
| SettingsCategoryRow | One translated goal per row, chevron for navigation. Five existing categories only; version is quiet footer text. |

Use Vazirmatn for Persian, the same family for English. Body 14–16px, page title 21px, next title 17px, supporting text 12–13px. Base spacing: 4, 8, 12, 16, 24px. Card radius 15px; widget radius 24px. Use 2px outline icons, 2.5px active icons. Keep headers and leading/trailing actions consistent across screen families.

## Semantic colors and implementation mapping

| Role | Light | Dark | App / native mapping |
| --- | --- | --- | --- |
| surface / raised | #fff7f5 / #ffffff | #0b1220 / #111d32 | Board `--bg` / `--panel`; map to page/card styles and widget background resources. |
| text / secondary | #202333 / #707382 | #f1f5f9 / #b7c5d7 | `--ink` / `--muted`; widget TextView colors. |
| accent / secondary accent | #be123c / #c2410c | #fb7185 / #fb923c | Theme registry and existing rose/orange scales; native action and selection tint. |
| dial marks / inactive icons | secondary text | secondary text | Faint hands use reduced opacity; meaningful labels use full text colors. |
| completion | accent + check + text | accent + check + text | Saved-state row, not an independent persisted preference. |
| reward | accent + blossom + date | accent + blossom + date | Progress history and static widget milestone. |

Garden and Twilight keep their IDs and registry colors. Custom is a visual reference without a new runtime ID. The current Android drawable is fixed ivory; theme-aware native resources still require implementation. Palette migration, backup/restore and contrast certification belong to implementation QA; this package does not claim they passed.

## Interaction and motion

Detail enter/return: 180–220ms; checkbox response: 100–140ms. Commit the action before feedback. Reduced motion substitutes an instant check/count and static milestone; no ripple or celebratory movement. Expanded clock needs a labeled expand/collapse alternative and must preserve Android edge Back. The static clock storyboard does not claim continuous dragging is implemented.

Widget controls are a browser simulation. Add selects the screen board containing the editor. Native Add must open that editor. Completion and undo stay on the widget; preserve the actionable row until undo expires. Retry failure retains the original count. Real action IDs, duplicate delivery, offline durability, undo history, process death and multi-instance reconciliation are S6 acceptance work, not proven by this mockup.

## Canonical settings homes and language review

| Goal | Canonical home | Contextual entry |
| --- | --- | --- |
| Prayer city, visibility, private titles, widget sections | Today & widget / امروز و ویجت | Planner shortcut opens the same category. |
| Sound and reminder defaults | Reminders & notifications / یادآورها و اعلان‌ها | Individual overrides stay in the item editor. |
| Theme, language, celebrations | Appearance & language / ظاهر و زبان | No duplicate toggle on Today. |
| Export and recovery | Backup & restore / پشتیبان‌گیری و بازیابی | Existing free recovery remains reachable. |
| Data deletion | Manage data / مدیریت داده‌ها | Exact destructive confirmation at the point of use. |

Category Back → Settings list → originating screen, in both languages. The landing list contains no standalone preference panels. Item edits and clock expansion require no new Settings control. All persistent controls use the canonical homes above.

## Review evidence and limits

All four added boards were rendered and inspected in Chrome. Checks cover visible alignment, stated widget bounds, Persian labels, English header/list direction, large-text wrapping and state placement. Static frames do not verify screen readers, live keyboard navigation between app pages, Android Back, native launcher scrolling, actual purchases, persistence, or reduced-motion animation performance. Native checks remain in S2/S6; reusable Figcraft components, constraints and sample-palette refresh remain V0-E.

The local/live release trackers were not synchronized during this pass. Do not infer owner sign-off or a release-ready status from these artifacts.
