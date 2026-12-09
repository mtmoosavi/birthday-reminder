# Android Today widget

The free Android home screen widget shows a live clock, today's saved Jalali birthdays, calendar events, and optional cached weather. Weather follows the city and visibility settings in **Settings → Today & widget** and is only shown for the current local day. Small widgets prioritize the schedule; taller widgets show more rows, and widgets at least 360 dp wide and 145 dp high arrange their content in two columns. Weather uses its compact form when a column is narrow. Text size affects how many rows fit. Tap the widget to open the app. An empty day displays a message; before the app has supplied data it asks the user to open the app. The widget follows the app's Persian or English language setting.

Full-version owners can choose Tasks, Lists, Habits, and Notes in **Settings → Today & widget**. All four are off by default. Each selected section uses one summary row; resize the widget to make room for more rows. Tasks and Lists show pending work, Habits shows unfinished progress for today, and Notes shows titles only. A verified full-version code also unlocks the options. Store purchase status is cached on this device for offline use and tracked separately for Myket and Bazaar.

The app copies a limited snapshot to private Android preferences on launch, resume, and saved data changes, including backup restoration. The native provider redraws on launcher updates (requested every 30 minutes), widget resize, and date, time, and time zone changes. Android and launchers can delay periodic updates. Birthday dates are prepared for 400 days; after that, the widget asks the user to open the app to renew them. Anyone who can see the home screen may see displayed titles. The snapshot does not contain note bodies, attachments, or phone numbers.

## Physical-device verification required

The build alone does not verify launcher behavior. On physical Android devices, install each store's debug build and:

1. Add and resize the widget on the launcher, including a small size and Persian RTL and English settings; check text clipping, contrast and tapping to open the app.
2. Use a free account and an individual page purchase. Confirm only Today appears, and the extra section controls stay locked. Enable and disable weather on Today and verify the widget follows that setting.
3. Buy or restore the full version. Enable each section, resize vertically, and verify the widget reflects edits, completion, deletions, and a backup restore. Restart offline and confirm the selected sections persist. Confirm a full-version access code unlocks the same controls until it expires, and Myket purchases do not unlock the Bazaar build or vice versa.
4. Leave the app closed across midnight and change time and time zone; check the date rolls over and stale items disappear. Check launcher update delays, reboot, and battery restrictions. Verify an empty day and a first install before opening the app.
5. Check multiple widget instances, app upgrade, removal and re-addition, and dates around Nowruz and Esfand 30. Confirm behavior on the Android versions and launchers targeted for release.

The widget has not been verified on a physical device.
