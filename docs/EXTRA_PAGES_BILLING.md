# Extra pages and store billing

The one-time product IDs for both stores are `notes`, `tasks`, `habits`, `lists`, and `full_version`. Create those products separately in each developer panel and set their prices before testing purchases. The full-version product unlocks all four pages. No products are created or published by this project.

## Price history and upgrade promise

Launch prices (1 toman = 10 rials):

| Product | Price (toman) | Price (rial) |
| --- | ---: | ---: |
| Each individual page: notes, tasks, habits, or lists | 59,000 | 590,000 |
| Full version (launch price) | 179,000 | 1,790,000 |

The full version is a one-time purchase with no subscription. It includes all paid pages, optional sections for the [Android home screen widget](ANDROID_WIDGET.md), and future upgrades. When adding paid pages or upgrades, ensure the full-version entitlement unlocks them for existing purchasers as well.

Set and verify the launch prices in each developer panel before release. The app uses the store price when available and the launch price as a fallback. At launch, the full version saves 57,000 toman over buying the four current pages individually.

The future target price for the full version is 299,000 toman (2,990,000 rial), subject to review as more paid pages or upgrades are added. At launch, describe 179,000 toman as the launch price. Only show a crossed-out price or advertise a discount from 299,000 toman once that is an actual regular price and the store supports the promotion.

For an inflation review, record the review date, inflation source and index, comparison period, proposed price, and decision below without removing previous entries. No inflation index was recorded for the baseline.

| Review date | Source and index | Comparison period | Proposed prices | Decision |
| --- | --- | --- | --- | --- |
| November 25, 2026 | Not recorded | Baseline | 29,000 / 100,000 toman | Initial prices agreed |
| November 29, 2026 | Launch pricing decision | Launch offer | 59,000 / 179,000 toman | Launch prices; future full-version target of 299,000 toman |

Set `MYKET_PUBLIC_KEY` to the app's Myket billing public key in the local Gradle user properties or pass it as a Gradle property when building. Do not confuse it with the Myket API token or the access-code private key. With no billing key, purchase and restore calls fail safely. Purchases and restore need verification on a device with a configured Myket account and products; inventory must be available to unlock purchases on app startup.

## Bazaar setup and separate builds

Register the same application package, `com.mtmoosavi.birthdayreminder`, in the Bazaar developer panel and create the five non-consumable, one-time products listed above. Configure the prices from the table, then obtain the app's Bazaar billing RSA public key. Add `BAZAAR_PUBLIC_KEY=...` to your local Gradle user properties (`~/.gradle/gradle.properties`) or pass `-PBAZAAR_PUBLIC_KEY=...` to Gradle. Never commit credentials; the public billing key is embedded in the Bazaar app. Complete Bazaar's own test-account and test-product setup before trying purchases. The public key is different from the developer account password, API tokens, and the app signing key.

The `myket` and `bazaar` Android product flavors use separate native source roots (`android/app/src/myket` and `android/app/src/bazaar`), billing SDKs, public-key properties, and Gradle output directories. Common app code remains shared. Both use the same application ID and existing signing configuration: compatible signing is necessary for one build to update the other without losing app data. They cannot be installed side by side with the same application ID. Store purchases are separate and cannot be restored across stores; switching stores may require purchasing again or using an access code.

Build debug variants with `npm run android` (Myket) or `npm run android:bazaar` (Bazaar). For the PowerShell builder, use `npm run android:offline -- -Store myket -Variant release` or `npm run android:offline -- -Store bazaar -Variant release`; pass `-GoOnline` when dependencies are not cached. APK names include the store, and Gradle places them under `android/app/build/outputs/apk/<store>/<variant>/`. Keep the correct APK with its matching store. Do not publish either build until both billing integrations have been built and tested on a device with their respective store, accounts, product IDs, keys, purchase, cancellation, and restore flows.

Bazaar uses the Poolakey SDK with local signature verification. Bazaar products and its checkout flow have not been verified against a configured account in this project yet. The official Poolakey integration reference is https://github.com/cafebazaar/Poolakey/tree/2.3.0.

The Myket SDK is downloaded from Myket's Maven repository, limited to the `ir.myket` group; other dependencies retain their existing repositories.

## Access codes

The signing key is `keystore/access-code-private.pem` and is ignored by Git. Back it up securely: losing it prevents issuing new codes compatible with the existing public key. Do not share it. The public verification key is `src/lib/access-public-key.json` and must ship with the app.

Create a code locally with `node scripts/access-codes.mjs issue notes`, `node scripts/access-codes.mjs issue tasks`, `node scripts/access-codes.mjs issue habits`, `node scripts/access-codes.mjs issue lists`, or `node scripts/access-codes.mjs issue full_version`. An optional UTC expiry date may follow the product, for example `node scripts/access-codes.mjs issue notes 2027-12-31`. Enter the generated code under “کد دسترسی دارم” on the store page. Codes are transferable and can be reused, so share them only with recipients you trust. A code is stored on the device and must be entered again after app data is cleared or on another device. The local verification key does not provide remote revocation; an expiry can limit future use.

`node scripts/access-codes.mjs init` creates a new key pair only when neither key file exists; never replace the existing key pair for a shipped build without planning migration of previously issued codes.
# Shop navigation

The shop is available from Settings → Manage data, alongside app-wide management tasks. Its navigation tab stays last and disappears when full-version access is active; Settings remains the canonical way to open it afterward. Individual pages remain reorderable.

