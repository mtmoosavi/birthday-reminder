# انتشار خودکار در مایکت و بازار

این سند دو مسیر انتشار خودکار را توضیح می‌دهد:

- **مایکت** — از طریق API رسمی انتشار (خودکار، از GitHub Actions یا سیستم خودتان)
- **بازار** — از طریق پنل پیشخوان (دستی؛ بازار API انتشار عمومی ندارد)

> یادآورها بدون اینترنت کار می‌کنند. آب‌وهوا، پشتیبان گوگل درایو و خدمات خرید فروشگاه از اینترنت استفاده می‌کنند.
> این اسکریپت‌ها بخشی از **فرآیند توسعه/انتشار** هستند و روی رایانه‌ی شما یا
> سرور CI اجرا می‌شوند؛ هیچ‌وقت داخل خود اپ قرار نمی‌گیرند.

---

## ۱) آماده‌سازی یک‌باره

### الف) توکن مایکت

۱. وارد [پنل توسعه‌دهندگان مایکت](https://developer.myket.ir) شوید.
۲. برنامه‌ی **یادآور تولد** را باز کنید.
۳. بخش **محصولات درون‌برنامه‌ای** → قسمت محصولات → **«توکن صحت‌سنجی»**.
۴. توکن را کپی کنید. (این توکن فقط برای ارتباط سرور‌به‌سرور است؛ آن را در اپ قرار ندهید.)

سپس یکی از این دو کار را انجام دهید:

- محلی: فایل `.myket-token` را در ریشه‌ی پروژه بسازید و توکن را در آن بگذارید
  (در `.gitignore` هست و کامیت نمی‌شود).
- CI: آن را به‌عنوان Secret با نام `MYKET_ACCESS_TOKEN` در تنظیمات مخزن GitHub ثبت کنید.

### ب) کلید امضای نسخه (Release keystore)

APK منتشرشده باید با کلید ثابت امضا شود؛ در غیر این صورت مایکت نسخه‌ی جدید
را روی نسخه‌ی نصب‌شده‌ی کاربران به‌روزرسانی نمی‌کند.

برای CI، این Secretها را بسازید (نام‌ها دقیقاً همین باشند):

| Secret | مقدار |
| --- | --- |
| `KEYSTORE_BASE64` | خروجی base64 از فایل `keystore/release.keystore` |
| `KEYSTORE_PASSWORD` | رمز keystore |
| `KEY_ALIAS` | نام کلید (مثلاً `birthday-reminder`) |
| `KEY_PASSWORD` | رمز کلید |

ساخت مقدار base64 در PowerShell:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("keystore\release.keystore")) | Set-Clipboard
```

> 🔐 **مهم:** فایل `keystore.properties` و فایل keystore هرگز نباید در مخزن
> عمومی قرار بگیرند. اگر رمزها جایی افشا شده‌اند، keystore را با رمز جدید
> دوباره بسازید (گم‌شدن کلید یعنی ناتوانی در به‌روزرسانی اپ).

---

## ۲) مسیر CI (GitHub Actions) — خودکار

فایل [`.github/workflows/release-myket.yml`](../.github/workflows/release-myket.yml):
دو APK امضاشده می‌سازد و شناسه بسته، نسخه، گواهی امضا و فروشگاه هر فایل را بررسی می‌کند.
در تنظیمات Actions، کلید عمومی پرداخت هر فروشگاه را با نام‌های `MYKET_PUBLIC_KEY` و
`BAZAAR_PUBLIC_KEY` به‌صورت Variable یا Secret ثبت کنید.

### اجرای دستی
از تب **Actions** → «Build signed Android candidates and release to Myket» → **Run workflow**. ورودی‌ها:

- `release_notes` — متن تغییرات (فارسی)؛ خالی بگذارید تا خودکار از `CHANGELOG.md` خوانده شود
- `publish` — پیش‌فرض خاموش است و تنها دو APK ساخته می‌شوند. با روشن کردن آن، فقط APK مایکت ارسال می‌شود.
- `manual_publish` — بعد از تأیید مدیر، انتشار دستی انجام شود
- `rollout` — درصد انتشار تدریجی (۱ تا ۱۰۰)

از بخش **Artifacts** همان اجرا فایل `birthday-reminder-<version>-myket-release.apk`
را برای مایکت و `birthday-reminder-<version>-bazaar-release.apk` را برای بارگذاری دستی در پیشخان بازار بردارید.

### اجرای خودکار با تگ
با ساختن و پوش‌کردن یک تگ مثل `v1.1.0`:

```bash
git tag v1.1.0
git push origin v1.1.0
```

هر دو فایل ساخته می‌شوند، فقط نسخهٔ مایکت ارسال می‌شود و GitHub Release هر دو فایل را دارد.

> `versionName` از `package.json` خوانده می‌شود و باید با تگ یکسان باشد. برای مثال،
> نسخهٔ `1.2.3` کد `10203` را دارد. پیش از ارسال، کد را با آخرین نسخه در هر دو فروشگاه مقایسه کنید.

---

## ۳) مسیر محلی — یک فرمان

### الف) فقط ساخت APK امضاشده

```powershell
.\scripts\build-offline.ps1 -Store myket -Variant release
.\scripts\build-offline.ps1 -Store bazaar -Variant release
# خروجی: APK builds/yadavar-tavalod-<version>-<store>-release.apk
```

برای کلون تازه، JDK 17، پلتفرم Android 34 و Build-Tools 34.0.0 را نصب کنید و در صورت نیاز `ANDROID_HOME` را روی مسیر SDK تنظیم کنید. گزینهٔ `-GoOnline` وابستگی‌های npm و Gradle را دریافت می‌کند. اگر `.apk-rebuild/init.gradle` موجود باشد، اسکریپت آن را برای استفاده از مخزن جایگزین Gradle به کار می‌گیرد.

اسکریپت پیش از کپی APK انتشار، امضا را بررسی می‌کند و اثر انگشت SHA-256 گواهی را نمایش می‌دهد. برای بررسی خودکار هویت امضاکننده، `ANDROID_SIGNING_CERT_SHA256` را روی اثر انگشت عمومی گواهی مورد اعتماد نسخهٔ منتشرشده تنظیم کنید.

یا ساده‌تر: روی `Build APK.bat` دوبار کلیک کنید → گزینه ۱.

### ب) ارسال به مایکت

```powershell
# نمایش بسته‌های موجود و وضعیت آن‌ها
npm run publish:myket:status

# ارسال آخرین APK ساخته‌شده برای بررسی
npm run publish:myket -- --notes "بهبود سرعت و رفع اشکال ها"

# تست بدون ارسال واقعی
npm run publish:myket -- --dry-run

# فقط آپلود، بدون ارسال برای بررسی
npm run publish:myket -- --no-commit

# ارسال برای بررسی با نگه‌داشتن برای انتشار دستی بعد از تأیید
npm run publish:myket -- --manual

# لغو درخواست بررسی فعلی
npm run publish:myket -- --revert
```

می‌توانید مسیر APK را هم صریح بدهید:

```powershell
npm run publish:myket -- --apk "APK builds/yadavar-tavalod-1.1.0-myket-release.apk"
```

### پ) متن تغییرات (release notes) و `CHANGELOG.md`

مایکت متن تغییرات را از فیلد `translationInfos` بسته می‌گیرد و در صفحه‌ی اپ،
بخش «تغییرات این نسخه»، به کاربر نشان می‌دهد. منبع حقیقت این متن فایل
[`CHANGELOG.md`](../CHANGELOG.md) است: یک تیتر `## <version>` به‌ازای هر نسخه و
دو زیربخش `### فارسی` و `### English`.

ترتیب اولویت هنگام ارسال:

1. `--notes "..."` و `--notes-en "..."`
2. `--notes-file <path>`
3. بخش مربوط به نسخه‌ی جاری در `CHANGELOG.md`

اگر هیچ‌کدام خالی نباشد، اسکریپت هشدار می‌دهد — چون نسخه‌ای که بدون متن
تغییرات منتشر شود، در صفحه‌ی اپ کادر «تغییرات» خالی دارد.

```powershell
# دیدن متنی که ارسال می‌شود (بدون تماس با API)
npm run publish:myket:notes

# دیدن payload خام مایکت (برای دیباگ)
npm run publish:myket:status -- --json
```

> توجه: `GET /release-bundle` متن تغییرات (و عنوان بسته) را برنمی‌گرداند و همیشه
> خالی نشان می‌دهد؛ این فیلد از سمت API فقط نوشتنی است. برای دیدن متن واقعی، پنل
> توسعه‌دهندگان → نسخه‌ی «در حال بررسی» → کادر «توضیحات نسخه» را ببینید.

در GitHub Actions هم اگر ورودی `release_notes` خالی باشد، همین متن از
`CHANGELOG.md` رندر می‌شود. پس هنگام آماده‌سازی هر نسخه، اول بخش نسخه‌ی جدید را
در `CHANGELOG.md` بنویسید و بعد تگ بزنید.

### ت) ارسال دوباره بعد از `--revert`

مایکت `versionCode` تکراری را نمی‌پذیرد و خطای `RepeatedVersionCode` می‌دهد. بعد
از `--revert` فایل قبلی روی بسته باقی می‌ماند، پس برای اصلاح متن تغییرات یا
انتشار تدریجی لازم نیست نسخه را دوباره بسازید؛ فقط اطلاعات را دوباره ثبت کنید و
بفرستید:

```powershell
npm run publish:myket -- --skip-upload --yes
```

### ج) از منوی `Build APK.bat`

بعد از ساخت نسخه با گزینه‌ی **۱**، گزینه‌ی **۵** (یا **۶** در منوی اصلی) آخرین
APK را به مایکت می‌فرستد.

---

## ۴) API مایکت که استفاده می‌شود

مبنا: `https://developer.myket.ir/api/partners/applications/{packageName}/release-bundle`

| مرحله | متد | مسیر | کار |
| --- | --- | --- | --- |
| ۱ | `PUT` | `/release-bundle` | ساخت/ویرایش بسته (عنوان، ترجمه‌ها، انتشار تدریجی) |
| ۲ | `PUT` | `/release-bundle/upload` | آپلود فایل APK به‌صورت `multipart/form-data` |
| ۳ | `POST` | `/release-bundle/commit` | ارسال بسته برای بررسی مدیر |

همه‌ی درخواست‌ها هدر `X-Access-Token` می‌خواهند. سرویس‌های بیشتر:
`GET /release-bundle` (لیست نسخه‌ها)، `DELETE /release-bundle/revert`
(لغو بررسی)، `DELETE /release-bundle` (حذف بسته‌ی جاری).

مرجع کامل: <https://myket.ir/kb/pages/developer-cd/>

---

## ۵) بازار (Cafe Bazaar)

بازار API رسمی انتشار ندارد؛ فقط API *خرید درون‌برنامه‌ای* دارد. آپلود نسخه
از طریق [پیشخوان](https://pishkhan.cafebazaar.ir) و دستی انجام می‌شود.

برای اینکه کار دستی سریع باشد، همین APK امضاشده را آپلود کنید و از فایل‌های
`store-assets/` و متن `STORE_LISTING.md` استفاده کنید.

---

## ۶) چک‌لیست هر انتشار

- [ ] `npm run typecheck` و `npm run build` بدون خطا
- [ ] `versionName` به‌روز شده (و `versionCode` بزرگ‌تر از نسخه‌ی قبل)
- [ ] APK با همان کلید همیشگی امضا شده (`apksigner verify`)
- [ ] بخش نسخه‌ی جدید را در `CHANGELOG.md` نوشته‌اید (`npm run publish:myket:notes` متن ارسالی را نشان می‌دهد)
- [ ] `npm run publish:myket:status` وضعیت درست را نشان می‌دهد
- [ ] پس از انتشار، `--status` را دوباره بزنید تا تأیید مدیر را ببینید
