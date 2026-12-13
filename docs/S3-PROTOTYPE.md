# S3 three-destination prototype

Open [the prototype](../visual-review/s3-prototype.html) in a browser. For a local URL, run `npm run dev` and open `/visual-review/s3-prototype.html` on the URL Vite prints. The prototype starts in Persian with Reminders showing Birthdays. Settings → Appearance & language switches language or theme. The URL options `?lang=en` and `?theme=dark` set the initial view. Reload the page for a fresh fixture.

## Browser acceptance, December 13, 2026

| Task | Reproduce and check |
| --- | --- |
| Add a birthday | Reminders → Add → Birthday. Enter a fictional name and choose 14 Azar. Save and find the same birthday in For others and in Today's all-day section. |
| Schedule a call | Reminders → Add → Check-in. Enter a fictional title, choose Saturday at 13:05 and Weekly, and save. Find it in Today and open its source record. Edit shows the matching title and repeat value. |
| Find a list | Daily plan → Notebook → Lists → Shopping list. Find Bread. Use the page Back button to reach Notebook and browser Back to return to Daily plan on the same date. |
| Edit Friday's routine | Daily plan → the date control → Friday, 20 Azar → Rest. Edit its title and set 25 minutes after noon prayer. Save and check the 12:35 result. The next Friday retains its original state. |

All four tasks passed in Microsoft Edge 157 in Persian RTL and English LTR, with the local file and the Vite URL at 390 × 844. The journeys also passed for both languages at 320 × 844 with root text at 200%. Additional checks covered Escape, restoring focus and scroll to the originating Today row, returning focus to the Notebook action, the Settings category → Settings list → Friday plan Back path, changing text direction in Settings, and reloading to clear the three test edits. The browser recorded no storage calls, off-origin requests or script errors during the journeys.

Date, weather, prayer time and reminder delivery use sample values. Owner and pilot review, Android Back and edge gestures, installed upgrades, store purchase and restore, real alerts and prayer timetable accuracy still require their own evidence. [S3 release tracker entry](https://docs.google.com/spreadsheets/d/13KcQ0hxvS75ixycra1vbiPTYnVN4DfvEs27YixvSaOA/edit#gid=1491247508&range=B16:H16)

## Proposed migration after D1

| Existing entry | Proposed destination and return path |
| --- | --- |
| `birthdays` | Reminders → Birthdays. Preserve the Jalali editor, birthday ID and reminder override. Start here on a fresh install. |
| `people` | Reminders → For others. Keep People and its contact details reachable there. Open existing check-in records by person ID. |
| `today` | Today. Each agenda row opens its source record and returns to the same Today position. |
| `calendar` | Daily plan → date header → calendar month. Open existing events by event ID on their stored date. |
| `prayer` | Daily plan → prayer block or plan menu. Preserve five-prayer tracking and قضا history even when the blocks are hidden. |
| `notes`, `lists` | Daily plan → Notebook → the matching collection and record. Keep undated notes and prior lists reachable with their existing grants. |
| `tasks`, `habits` | Daily plan → the matching task or habit view. Keep existing task data, habit history and insights under their current grants. |
| `store` | Settings → Manage data → Store. Locked previews may open the same Store. Keep it out of the migrated tab order. |

For upgrades, read the stored `birthday-reminder-navigation-order` from the app's backup storage, then map accessible legacy tabs to their parents in original order. Keep the first occurrence of each parent, skip unknown entries and Store, and append missing parents in the proposed default order. Resolve saved paid preference using its existing grant once inventory and codes load. For example, an owner with `lists, today, calendar, people` opens Daily plan first and sees Daily plan, Today, Reminders. Verify an unavailable paid favorite, a malformed or missing order, and a user interaction during asynchronous inventory lookup.

Reuse the five product IDs `notes`, `tasks`, `habits`, `lists` and `full_version`, as well as existing signed-code scopes. Individual owners retain their purchased capabilities wherever those capabilities move. Full owners retain the paid pages, current widget options and documented future-upgrades promise. A prototype access state is a fixture. D1 still owns the launch offer, note pinning, widget scope and approval for production migration. [Current billing contract](EXTRA_PAGES_BILLING.md)

Verify upgraded records through a v1 backup and an installed upgrade with representative legacy local storage. Keep record and notification identities when changing presentation. Existing scheduled payloads carry `birthdayId`, `personId`, `eventId`, `habitId` and `noteId` for their respective families. Resolve them to the canonical editor, test missing or no-longer-accessible items, and verify single delivery and Back from an app launch or a warm app. The current widget tap opens `MainActivity`. Keep that launch path functional and route any future record-level links through the same lookup. Real store accounts, an old/new signed candidate pair, reboot and offline/reinstall restore checks are release evidence still to collect.

## Control ownership

Birthday and call editing belong to their records. Friday's one-date edit belongs to Daily plan. Notebook is the collection entry for Notes and Lists. App-wide controls belong in Settings: Store in Manage data, reminder defaults and sound in Reminders & notifications, future prayer city and prayer-block visibility in Today & widget. Back from a category returns to the Settings list, then to the originating surface. [Product handoff](SOL_RELEASE_HANDOFF.md)

## App visual review, December 14, 2026

The running app was reviewed at 360 × 780 with the same fictional day, 11:45 clock, a noon call, and a 13:30 break. [Persian, light](../visual-review/s3-today-fa.png) and [English, dark](../visual-review/s3-today-en.png) show the actual Today screen; the sample records are browser fixtures. The clock's labeled expand control was exercised in both languages with reduced motion in English. There was no page-wide horizontal overflow in the 360 px captures or at 200% root text. The review does not establish device gesture, keyboard inset, purchase, migration or notification behavior.

D1's paid offer and pricing decision and the human pilot remain open. No phone was connected during this review; Android system Back, cutout, keyboard and real-device touch behavior still need physical verification.
