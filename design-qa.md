# Today and navigation QA

Reviewed November 29, 2026, in the local browser using a 320 CSS-pixel phone frame and fictional data. Checked English in dark mode and Persian in light mode, including Persian at a 32 px root font (200%). The narrow frame had 305 px of usable width while its scrollbar was visible; the document did not scroll horizontally.

| Scenario | Observed |
| --- | --- |
| Empty Persian day | The clock, Add event, Up next and the empty Birthday and Events sections had readable labels. No empty schedule disclosure appeared. |
| Busy English day | Two events at the same minute both appeared under Up next, with the time shown once. The long title wrapped in full. A nearby event and an unfinished habit combined with the pair into a marker labeled 4. The completed habit appeared in Today's habits and stayed out of Up next and the clock. |
| Large Persian text | The long title and the shared time were present with Persian digits. The content still fit the available width. |
| Navigation and details | The original floating bar shows individual page icons. At 320 px the six standard pages fit with 44 px targets. Extra pages scroll horizontally when available. Settings is labeled in the header. The Calendar editor focused the event title; Escape and Save returned to Today. |
| Page order | In a 320 px browser preview, a simulated long press and drag moved a tab inline. The keyboard page-order dialog announced the new position; reload restored the order and opened its first page. |
| Page swipes | Simulated 32 px swipes in both directions followed the displayed tab order, as did an 18 px quick flick. A vertical gesture did not change pages. English and Persian use the same physical order and localized names. Physical touch feel is still a device check. |
| Notification wording | Tests cover English and Persian same-day, tomorrow and advance birthday messages, Persian digits and custom note text. Locale changes rebuild pending reminders. Android delivery and TalkBack remain device checks. |

The 1024 px source image at the repo root is a reference only for the dial and how it conveys information. The implementation keeps titles and times in a readable list below the dial, uses count markers for overlaps, and gives Add event its own labeled control. The app keeps its own navigation bar, and Birthdays stays the default start page.

The browser capture timed out, so the matched-width screenshot comparison remains open. Before sign-off, capture both screens at the same content width and check the installed candidate with TalkBack, Android display/font scaling, and a scheduled alert after switching language with the app closed.
