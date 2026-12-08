# Google Play Release Guide (Keepsake)

Everything that can be prepared in the repo is done. This file lists what only **you** can do in the consoles, in order, with copy-paste answers.

## 0. Already done in the repo
- Expo SDK 58 (RN 0.88, React 19) so the app targets the current Android API level required by Google Play.
- `android.package` = `com.keepsake.motivationcapsule`, `versionCode` managed by EAS (`autoIncrement`).
- Minimal permissions (`POST_NOTIFICATIONS`, `INTERNET`). Photos/videos use the system photo picker, so no restricted media permission declaration is needed.
- Public pages in `docs/`: `privacy.html`, `terms.html`, `delete-account.html`.
- Store graphics in `store/android/`: `icon-512.png`, `feature-graphic-1024x500.png` (placeholders; replace with your own artwork when ready).
- Account deletion in-app (Settings → Delete Account & Data) plus the web deletion page (required by Play).

## 1. Replace placeholders (5 min)
1. `docs/*.html`: replace `REPLACE_WITH_CONTACT_EMAIL` with a support email you are happy to show publicly.
2. Publish the pages: GitHub repo → Settings → Pages → Source: `main` branch, folder `/docs`. URLs become:
   - Privacy: `https://denizilicali.github.io/MotivationApp/privacy.html`
   - Terms: `https://denizilicali.github.io/MotivationApp/terms.html`
   - Delete account: `https://denizilicali.github.io/MotivationApp/delete-account.html`
3. `eas init` (creates the EAS project) and put the real id into `app.json` → `extra.eas.projectId` and `.env`.
4. Replace `assets/icon.png`, `adaptive-icon.png`, `splash-icon.png` with final artwork (1024×1024) when you have it. The adaptive icon foreground needs about 33% padding.

## 2. Backend (once)
`supabase db push`, deploy the two Edge Functions, schedule pg_cron, configure Google sign-in (see `RELEASE_GUIDE.md` §3). Android sign-in uses the web OAuth flow with redirect `keepsake://auth/callback`.

## 3. Play Console account
1. https://play.google.com/console → create a **personal** developer account (one-time 25 USD). Complete identity verification.
2. Payments profile (needed to sell subscriptions).
3. Personal accounts must run a **closed test with at least 12 testers for 14 continuous days** before applying for production. Check the current rule in Play Console → Dashboard.

## 4. Build and first upload
```bash
eas build --platform android --profile production      # produces a signed .aab
```
Download the `.aab` from the EAS build page and upload it **manually** the first time: Play Console → Testing → Internal testing → Create release. (`eas submit` only works after a first manual upload and a service account key.)

Opt in to **Play App Signing** when asked (default). EAS keeps your upload key.

## 5. Store listing (copy/paste)
**App name:** Keepsake: Future Self Capsule
**Short description (80):** Daily motivation and time capsules: seal messages, photos and videos for later.
**Full description:**
```
Keepsake gives you one thoughtful message every day, and a place to write to the person you will be tomorrow, next year, or in a decade.

DAILY MOTIVATION
• A fresh message every day, beautifully presented
• Save your favorites and share them
• Gentle daily reminder at the time you choose

TIME CAPSULES
• Write a letter to your future self and seal it until a date you choose
• Quick unlock presets: 1 week, 1 month, 6 months, 1 year, 3 years, 5 years
• Get a notification the moment a capsule unlocks
• Sealed means sealed: nobody, including you, can read it early

KEEPSAKE PREMIUM
• Unlimited sealed capsules and saved messages
• Seal photos and videos inside your capsules
• Cancel any time in Google Play

PRIVATE BY DESIGN
No ads. Your capsules are visible only to you, only after they unlock. Delete any capsule or your whole account at any time.
```
**Category:** Lifestyle · **Tags:** Lifestyle, Self-improvement
**Contact email / website:** your support email / the GitHub Pages index
**Privacy policy URL:** the privacy URL above

Graphics: icon `store/android/icon-512.png`, feature graphic `store/android/feature-graphic-1024x500.png`. Phone screenshots: take 4–8 from a real device or emulator (Today, Create capsule with presets, Capsule list, Opened letter, Premium). 16:9 or 9:16, min 320 px, max 3840 px.

## 6. App content forms (answers)
- **Privacy policy:** URL above.
- **Ads:** No ads.
- **App access:** All functionality available without special access (guest mode). Capsules need sign-in; if reviewers ask, provide a Google test account.
- **Content rating (IARC questionnaire):** category *Utility/Reference or Lifestyle*; no violence, sexual content, gambling, drugs; user-generated content: users can only see their own content (no sharing between users). Expected rating: Everyone.
- **Target audience:** 18+ (avoids the Families policy).
- **News app:** No. **COVID-19 app:** No. **Government app:** No. **Financial features:** No.
- **Data safety:**
  - Data collected: *Email address* (account, optional), *User IDs*, *Photos and videos* (capsule attachments), *Other user-generated content* (capsule text), *Purchase history* (via Google Play/RevenueCat), *Device or other IDs* (push token).
  - Purpose: App functionality, Account management. Not used for advertising or analytics.
  - Shared with third parties: No (processors only: Supabase, Expo push, RevenueCat).
  - Encrypted in transit: Yes. Users can request deletion: Yes (in-app + web URL above).
- **Data deletion:** account deletion URL `.../delete-account.html`.
- **Permissions declarations:** none restricted (no SMS, call log, all-files, photo/video media permissions).

## 7. Subscriptions
1. Play Console → Monetize → Products → Subscriptions → create `keepsake_premium` with base plans `monthly` and `yearly` (suggested 3.99 USD and 29.99 USD, add a 7-day free trial offer if you like). Activate them. A subscription product requires the app to be uploaded to a test track first.
2. RevenueCat → add an Android app (`com.keepsake.motivationcapsule`), upload a Google service-account JSON (Play Console → Setup → API access; grant "View financial data" and "Manage orders and subscriptions"), import the products, attach them to entitlement `premium` and the default offering (monthly, annual packages).
3. Put the public Android key into `.env` as `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` and as an EAS secret so release builds include it:
```bash
eas secret:create --scope project --name EXPO_PUBLIC_REVENUECAT_ANDROID_KEY --value goog_xxx
eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_URL --value https://xxx.supabase.co
eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value xxx
```
4. Add license testers (Play Console → Settings → License testing) to try purchases for free.

## 8. Testing track → production
1. Internal testing (immediate, up to 100 testers): verify install, sign-in, notifications, purchase.
2. Closed testing: add 12+ testers (a Google Group or an e-mail list), roll out the same build, keep it live 14 days.
3. Apply for production access (Dashboard), answer the questions, then Production → Create release → roll out.
4. First review usually takes a few days.

## 9. Later releases
```bash
eas build --platform android --profile production --auto-submit   # after service account is configured
```
Put the Play service account key at `./google-play-service-account.json` (git-ignored) for `eas submit`.

## 10. Several apps with one account
The 25 USD fee is once per developer account, not per app. Each new app repeats §3 closed-test requirement, §5–6 forms and §7 products. Reuse this repo as the template (theme, RevenueCat, Supabase pattern). Keep each app distinct in purpose and design: repetitive or low-quality apps violate Play's spam policy.
