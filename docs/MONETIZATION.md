# Monetization: Keepsake Premium (RevenueCat)

## Model
| | Free | Premium |
|---|---|---|
| Daily quote, sharing, reminders | ✅ | ✅ |
| Saved messages | 10 (`FREE_FAVORITES_LIMIT`) | Unlimited |
| Photos & videos in capsules | ❌ | ✅ up to 6 per capsule (photos ≤ 20 MB, videos ≤ 50 MB) |
| Sealed time capsules at once | 3 (`FREE_CAPSULE_LIMIT`) | Unlimited |

Opened capsules do not count toward the limit. Removing a saved message is always allowed; the saved-message gate is in `app/(tabs)/index.tsx` (`/paywall?reason=favorites`). The limit is enforced in `app/capsule/create.tsx`
(redirects to `/paywall?reason=limit`); the paywall is `app/paywall.tsx`; state lives in
`src/context/PurchasesContext.tsx`; SDK calls in `src/services/purchaseService.ts`.

## Photo & video attachments (Premium)
- UI: `src/components/MediaPicker.tsx` (create screen), `src/components/MediaGallery.tsx` (opened capsule); logic: `src/services/mediaService.ts`.
- Storage: private bucket `capsule-media` (created by migration `20261208000001_capsule_media.sql`), paths `{user_id}/{capsule_id}/{uuid}.ext`.
- Security (verified by `supabase/tests/capsule_media_test.sql`): files are unreadable until the capsule's `unlock_at` (server time), unreadable by other users, and can only be attached within 30 minutes of sealing. Deleting a capsule or the account removes the files.
- The premium check for attachments is client-side (like the other limits); the server enforces ownership, count (6) and size/type limits.

## One-time setup (RevenueCat dashboard)
1. Create a project at https://app.revenuecat.com and add an **iOS** app (bundle ID `com.keepsake.motivationcapsule`) and an **Android** app (package `com.keepsake.motivationcapsule`).
2. Create products in the stores first:
   - **App Store Connect → Subscriptions**: one subscription group "Keepsake Premium" with `keepsake_premium_monthly` and `keepsake_premium_yearly`.
   - **Google Play Console → Monetize → Subscriptions**: same IDs (base plans monthly / yearly).
   - Suggested pricing: ~2.99 €/month, ~19.99 €/year (7-day free trial on yearly).
3. In RevenueCat: **Products** → import both. **Entitlements** → create `premium` (exact identifier) and attach both products.
4. **Offerings** → edit `default` (set as *current*), add packages **Monthly** and **Annual** ($rc_monthly / $rc_annual) pointing at the products.
5. Copy the public SDK keys (`appl_…`, `goog_…`) into `.env` locally and into EAS secrets for builds:
   ```bash
   eas secret:create --scope project --name EXPO_PUBLIC_REVENUECAT_IOS_KEY --value appl_xxx
   eas secret:create --scope project --name EXPO_PUBLIC_REVENUECAT_ANDROID_KEY --value goog_xxx
   ```
6. App Store Connect: complete the **Paid Apps Agreement**, tax and banking info; attach the subscriptions to the app version you submit for review (screenshot of the paywall required).
7. Google Play: link a service account in RevenueCat (Project settings → Google Play) so receipts can be validated.

## Testing
- Purchases need a native build, **not Expo Go**: `eas build --profile development --platform ios`.
- iOS: use a Sandbox Apple ID (App Store Connect → Users and Access → Sandbox). Android: add license testers and install from the internal track.
- Without SDK keys the app runs normally; the paywall shows "purchases unavailable" and everyone stays on the free tier.

## Known limitations / hardening ideas
- The capsule limit is enforced client-side. A determined user could bypass it on a modified client. To enforce server-side, add a RevenueCat webhook → Supabase Edge Function that writes `is_premium` to a table, and check it in the capsule-creation RPC.
- Apple requires the in-app "Restore purchases" button and renewal terms on the paywall (both included) plus a working Terms of Use link and Privacy Policy URL in App Store Connect.
