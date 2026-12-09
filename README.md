# یادآور تولد — Birthday Reminder

یک برنامه‌ی زیبا برای یادآوری آفلاین تولد عزیزان، با **تقویم شمسی
(جلالی)** و **اعلان‌های بومی اندروید**.

A birthday reminder with a **Shamsi (Jalali) calendar** and **native Android notifications**.
Core reminders work offline. Android users can optionally connect Google Drive for
encrypted backup and restore; the separate manual file and document-picker backups remain available.
See [`docs/DRIVE_BACKUP_SETUP.md`](docs/DRIVE_BACKUP_SETUP.md) for setup, recovery,
retention limits, and device-testing requirements.

## امکانات / Features

- **تقویم شمسی** — ثبت و نمایش تاریخ‌ها با تقویم جلالی
- **اعلان بومی** — یادآور واقعی روی گوشی (حتی وقتی برنامه بسته است)
- **تنظیمات یادآور** — انتخاب زمان‌های دلخواه (۳۰/۱۴/۷/۳/۱ روز قبل و روز تولد)
  و ساعت دقیق ارسال
- **اعلان آزمایشی** — برای اطمینان از کارکرد اعلان‌ها
- **رابط فارسی RTL** — کاملاً راست‌چین با فونت وزیرمتن
- **تولد امروز و این هفته** — با جشن و افکت کاغذرنگی
- **محاسبه سن**، **یادداشت برای هر فرد**، **مرتب‌سازی خودکار بر اساس نزدیک‌ترین تولد**
- **حریم خصوصی** — یادآورها آفلاین هستند و برنامه تبلیغ و ردیاب ندارد
- **آیکون و اسپلش اختصاصی** از تصویر کیک رنگی

## پیش‌نیازها / Prerequisites

- Node.js 18+
- JDK 17
- Android SDK (API 34 + Build-Tools 34.0.0)

## توسعه / Development

Today shows current weather for a city you choose. Use Settings → Today & widget
to change the city or hide the weather strip. To enable WeatherAPI.com, set
`VITE_WEATHER_API_KEY` in a local `.env` file or the build environment. Builds
without a key hide weather. Weather requests are limited to one every six hours
per installation; city searches are additional requests. Vite embeds the key in
the app, where it can be extracted, so use a restricted key and monitor usage;
a server-side proxy is needed to keep a production key secret.

```bash
npm install
npm run dev            # اجرای نسخه وب (مرورگر)
npm run typecheck      # بررسی تایپ‌ها
npm run icons          # ساخت مجدد آیکون‌ها از تصویر اصلی
npm run store-assets   # ساخت تصاویر فروشگاه
```

> نکته: اعلان‌ها فقط در نسخه بومی اندروید کار می‌کنند، نه در مرورگر.

## ساخت اپلیکیشن اندروید / Android build

```bash
npm run build          # ساخت فایل‌های وب در dist/
npx cap sync android   # همگام‌سازی با پروژه اندروید
cd android
./gradlew.bat assembleDebug     # APK آزمایشی
./gradlew.bat assembleRelease   # APK امضاشده برای انتشار
```

خروجی انتشار: `android/app/build/outputs/apk/release/app-release.apk`

### ساخت آفلاین / Offline build

ساده‌ترین راه: روی فایل `Build APK.bat` در ریشه‌ی پروژه دوبار کلیک کنید. همین.

اگر یک‌بار پیش‌نیازها را نصب کرده‌اید (`npm install` و یک بیلد آنلاین)، می‌توانید هر بار بدون اینترنت APK بسازید:

```bash
npm run android:offline                          # APK آزمایشی (debug)
.\scripts\build-offline.ps1 -Variant release     # APK انتشار (release)
.\scripts\build-offline.ps1 -Install             # ساخت + نصب روی گوشی متصل
.\scripts\build-offline.ps1 -GoOnline            # بار اول / به‌روزرسانی وابستگی‌ها
```

`scripts/build-offline.ps1` خودش JAVA_HOME و ANDROID_HOME را پیدا می‌کند، ساخت را
به‌صورت `--offline` انجام می‌دهد و خروجی را در پوشه‌ی `APK builds/` کپی می‌کند.
برای اجرا در PowerShell ویندوز همین دستورها کافی است.

### امضای دیجیتال (Release signing)

فایل `keystore.properties` در ریشه پروژه (و در `.gitignore`) قرار دارد و شامل
مسیر و رمزهای کلید امضا است. اگر این فایل نباشد، بیلد ریلیز به‌صورت
بدون‌امضا (unsigned) ساخته می‌شود و شکست نمی‌خورد.

> **مهم:** فایل `keystore/release.keystore` و رمزهای آن را جای امن نگه دارید.
> گم شدن آن یعنی ناتوانی در آپدیت برنامه در بازار/مایکت.

## ساخت اپلیکیشن iPhone / iOS build

همان کد React با Capacitor روی iOS هم اجرا می‌شود و برنامه کاملاً آفلاین می‌ماند.

```bash
npm ci
npm run ios:sync      # ساخت وب + cap sync ios + همگام‌سازی نسخه
npm run ios:open      # باز کردن پروژه در Xcode
```

> ⚠️ ساخت و امضای نسخه‌ی iOS فقط روی **macOS + Xcode** ممکن است.
> جزئیات کامل (آیکون، TestFlight، محدودیت ۶۴ اعلان iOS و نکته‌ی انتشار از ایران):
> [`docs/IOS.md`](docs/IOS.md)

## ساختار پروژه

```
src/
  App.tsx                     صفحه اصلی + لیست تولدها
  components/
    SettingsScreen.tsx        صفحه تنظیمات (اعلان، زمان، داده‌ها)
    ui/                       کامپوننت‌های پایه (Button, Input, Switch, ...)
  lib/
    jalali.ts                 تبدیل و محاسبات تقویم شمسی
    notifications.ts          موتور اعلان بومی (زمان‌بندی سالانه)
    settings.ts               بارگذاری/ذخیره تنظیمات
    utils.ts                  cn()
android/                      پروژه بومی Capacitor (Android)
ios/                          پروژه بومی Capacitor (iOS)
docs/
  PRIVACY_POLICY.md           سیاست حریم خصوصی (برای فروشگاه)
  STORE_LISTING.md            متن و اطلاعات فروشگاه بازار/مایکت
  PUBLISHING_CHECKLIST.md     چک‌لیست انتشار
  PUBLISHING_AUTOMATION.md    انتشار خودکار در مایکت (API) و راهنمای توکن‌ها
  IOS.md                      راهنمای ساخت و انتشار نسخه‌ی iPhone
scripts/
  generate-icons.mjs          ساخت آیکون‌ها از تصویر اصلی
  generate-store-assets.mjs   ساخت تصاویر فروشگاه
  publish-myket.mjs           ارسال APK به مایکت از طریق API رسمی
  sync-ios-version.mjs        همگام‌سازی نسخه با پروژه‌ی Xcode
store-assets/                 تصاویر آماده برای آپلود در فروشگاه
CHANGELOG.md                  متن تغییرات هر نسخه (منبع release notes مایکت)
```

## انتشار در بازار و مایکت

همه‌ی اطلاعات، متن‌ها، سیاست حریم خصوصی و چک‌لیست در پوشه `docs/` آماده است.
خلاصه:

1. حساب توسعه‌دهنده در [بازار](https://pishkhan.cafebazaar.ir) و
   [مایکت](https://developer.myket.ir) بسازید (احراز هویت با کد ملی + شبا).
2. `npm run build && npx cap sync android` سپس
   `cd android && ./gradlew.bat assembleRelease`
3. برای **مایکت** نیازی به آپلود دستی نیست: آخرین APK را با یک فرمان بفرستید.
   ```powershell
   npm run publish:myket:status                       # وضعیت نسخه‌ها
   npm run publish:myket                              # ارسال برای بررسی
   ```
   متن «تغییرات این نسخه» خودکار از `CHANGELOG.md` خوانده می‌شود؛ قبل از تگ زدن
   بخش نسخه‌ی جدید را همان‌جا بنویسید (پیش‌نمایش: `npm run publish:myket:notes`).
   یا به‌صورت خودکار از GitHub Actions (تب Actions → «Release to Myket»).
4. برای **بازار** فایل `app-release.apk` را از پنل پیشخوان آپلود کنید.
5. آیکون، کاور و اسکرین‌شات‌ها را از `store-assets/` آپلود کنید.
6. لینک سیاست حریم خصوصی (منتشر شده روی GitHub Pages) را وارد کنید:
   <https://mtmoosavi.github.io/birthday-reminder/>

جزئیات کامل: [`docs/STORE_LISTING.md`](docs/STORE_LISTING.md) و
[`docs/PUBLISHING_CHECKLIST.md`](docs/PUBLISHING_CHECKLIST.md) —
انتشار خودکار مایکت: [`docs/PUBLISHING_AUTOMATION.md`](docs/PUBLISHING_AUTOMATION.md)

## مجوزها / Permissions

برنامه فقط مجوزهای ضروری را می‌خواهد:

- `POST_NOTIFICATIONS` — ارسال یادآور
- `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM` — یادآور در ساعت دقیق
- `RECEIVE_BOOT_COMPLETED` — حفظ یادآورها بعد از ری‌استارت
- `VIBRATE` — لرزش اعلان

برنامه برای امکانات اختیاری آنلاین مانند پشتیبان گوگل درایو به اینترنت دسترسی دارد؛
یادآوری‌های اصلی بدون اینترنت کار می‌کنند.

## حریم خصوصی

اطلاعات به‌صورت محلی نگهداری می‌شوند؛ در صورت فعال‌سازی پشتیبان گوگل درایو،
نسخهٔ رمزگذاری‌شده به حساب گوگل انتخاب‌شده ارسال می‌شود.
متن کامل: [`docs/PRIVACY_POLICY.md`](docs/PRIVACY_POLICY.md)

## تکنولوژی / Tech stack

React 18 · TypeScript · Vite · Tailwind CSS · Capacitor 6 · lucide-react
