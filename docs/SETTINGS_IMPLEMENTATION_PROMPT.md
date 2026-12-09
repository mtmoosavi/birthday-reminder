# Implementation prompt: organize Settings

Reorganize only Settings in this app. Read the root AGENTS.md and inspect the current SettingsScreen and its child components before editing. Preserve existing work. The goal is that a user sees a short list of choices on opening Settings and sees the relevant controls after choosing one. Keep the existing Settings entry button and header shortcuts. Leave the floating navigation bar, tabs, tab order, gestures, startup page, Today screen and global styling unchanged.

Inside Settings, use the existing header and five compact category rows. Make the entire row one labeled button. Use the current app's surfaces, type, accents and icons; use direction-aware chevrons. A short status such as “Permission needed” belongs on the corresponding row when accurate. Avoid a grid, new tabs, permanent warning banners or a second visual theme. Show the version quietly in the footer.

| Category | Move these controls and their related content together |
| --- | --- |
| Reminders & notifications / یادآورها و اعلان‌ها | Notification status, permission request or recovery instructions, and test notification with its result. Keep per-birthday reminder editing with the birthday. |
| Appearance & language / ظاهر و زبان | Existing theme choices and language selector. Keep “فارسی / English” visible in the row summary so someone using the wrong language can find it. |
| Today & widget / امروز و ویجت | Existing weather preferences only when enabled, and widget preferences only where supported. Hide the row if neither applies. Do not change Today or the widget itself. |
| Backup & restore / پشتیبان‌گیری و بازیابی | Offer two clear paths: manual file and encrypted Google Drive where available. Show each path's explanation, buttons, warnings, progress and results together. Drive connection, recovery key, scheduling, disconnect and deletion stay in the Drive path. |
| Manage data / مدیریت داده‌ها | Saved birthday count and “Delete all birthdays”. Keep the existing confirmation and cancel path; make clear this action affects birthdays. |

Inventory every existing control and retain its behavior, saved values, platform checks, translations, confirmations and async feedback. Reuse the current settings components and handlers. Changing sections must not silently cancel or restart an operation. Use one ordered category definition to drive row visibility and detail selection so future settings follow AGENTS.md. Keep category selection local to Settings. In-screen Back and Android Back should return from detail to its parent before leaving Settings; restore focus to the opening row.

Acceptance: on first opening Settings, no theme grid, backup form, test button or delete action is expanded. A user can reach any category in one tap. Confirm language switching, permissions, backup feedback, safe cancellation, feature visibility and Back behavior. Run typecheck and the production build. Inspect a narrow screen in Persian RTL and English LTR, light and dark, and compare the app navigation before and after. Report which checks ran and which require a phone. Do not request live permissions, delete real data or use a production backup to demonstrate the layout.
