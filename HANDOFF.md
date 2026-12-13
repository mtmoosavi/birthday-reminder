# Birthday Reminder handoff

Reviewed December 9, 2026. The package declares version 1.1.0.

## Project and status

A Persian and English planner with Jalali birthdays, native reminders, notes, contacts, habits and calendar pages. The core planner works offline. The current source also includes Today and its schedule/clock UI, optional city weather, Android home-screen widget, per-birthday alert settings, theme and navigation updates, encrypted Google Drive backup for Android, and Myket/Bazaar billing for extra pages.

Start with [README](README.md) and [product rules](AGENTS.md). React screens and app state live under `src/`. Persistence, Jalali date math, scheduling, billing, weather and widget payloads are under `src/lib/`. `android/` contains native Capacitor bridges and store-specific billing sources. `ios/` contains the separate iOS runner. [Design QA](design-qa.md), `birthday-reminder-ui.figcraft`, `visual-review/` and `store-assets/` explain the design iterations.

## Setup and dependencies

- Node 18+ and npm (`npm ci`). The lockfile resolves React 18, TypeScript, Vite 5, Tailwind 3, Lucide and Capacitor 6. Capacitor plugins handle App lifecycle, local notifications, splash screen and status bar. Local Node 20.18.1 was verified.
- For Android, use JDK 17, Android SDK platform 34 and Build Tools 34.0.0. The Gradle wrapper and Android Gradle Plugin are 8.2.1. The local `.android-sdk/` and generated native assets can be recreated. `npm run android` builds Myket debug, `npm run android:bazaar` builds Bazaar debug, and [the offline script](scripts/build-offline.ps1) supports cached dependencies.
- For iOS, prepare with `npm run ios:sync` and build/sign on macOS with Xcode. See [iOS setup](docs/IOS.md).
- Configure the signing key and store billing keys through the local release settings or CI secrets. Drive requires the Android OAuth registrations for the package and each candidate's actual signing certificate. A local `VITE_WEATHER_API_KEY` enables WeatherAPI and is embedded in the client. Follow [Drive setup](docs/DRIVE_BACKUP_SETUP.md), [billing setup](docs/EXTRA_PAGES_BILLING.md) and [release automation](docs/PUBLISHING_AUTOMATION.md) for provisioning. Keep signing and publishing credentials outside source control.
- FigCraft edits the design files. It is separate from the app build.

## Validation and current tasks

**December 13 update.** S1-A, S1-B, S2-A and S2-B are in Review. The implementation baseline is `6ededbe`. The follow-up fixes passed typecheck, the production build and 41 Node tests, including Android time-zone and storage-read regressions. See [S1 and S2 evidence](docs/S1-S2.md) for bilingual screenshots, build evidence and remaining device checks. Build the reviewed changes with publishing disabled before sign-off.

On December 9, `npm run typecheck` and all 23 Node tests in `scripts/*.test.mjs` passed. Android unit tests, fresh signed APKs, physical-device reminders, live transactions and Drive recovery remain separate acceptance gates.

1. Resolve or verify durable birthday writes, partial reminder restore, iOS notification-slot sharing, system Back from Settings and version-label consistency. [Current backlog](FUTURE_WORK.md)
2. Run CI with publishing disabled and inspect separate signed Myket and Bazaar candidates. Verify flavor, keys and signing fingerprints, then test billing, reminders after reboot, widget, stores and Drive in both languages. [Sol release handoff](docs/SOL_RELEASE_HANDOFF.md) · [Release checklist](docs/PUBLISHING_CHECKLIST.md)
3. Keep Birthdays as the fresh-install start and Today as an overview. Route persistent controls through the existing Settings categories and check Persian RTL and English LTR for changes. [Product rules](AGENTS.md)
