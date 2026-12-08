# Data Retention & Privacy Policy (MVP)

## 1. Data Collected

### Guest Mode (Unauthenticated)
- Stored **only locally on the user's device** via AsyncStorage:
  - Language preference, notification time preference, onboarding completion state
  - Favorite quote IDs
  - Unsubmitted capsule draft (if started)
- No personal data is transmitted to backend servers while browsing as a guest.

### Authenticated Mode (Apple or Google Sign-In)
- Stored in Supabase PostgreSQL with Row Level Security (`auth.uid()` isolation):
  - `auth.users`: Authentication provider identity and email (if shared by provider)
  - `public.profiles`: Language, IANA timezone, preferred daily notification time (`HH:mm`), notification enabled flag
  - `public.favorite_quotes`: References to saved quote IDs
  - `public.capsules`: Capsule title, creation timestamp (UTC), unlock timestamp (UTC), opened timestamp (UTC), status
  - `public.capsule_contents`: Private capsule message body (protected by server-time RLS)
  - `public.push_tokens`: Expo Push Token and platform (`ios` / `android`)
  - `public.notification_jobs`: Unlock notification schedule state (`scheduled_at`, `status`, `sent_at`) — contains **no** capsule text or title

## 2. Sensitive Data Handling
- Application logs pass through `src/lib/logger.ts`, which automatically redacts `content`, `token`, `email`, `authorization`, JWTs, and Expo Push Tokens.
- Push notification payloads for unlocked capsules contain only generic localized copy (`"A time capsule is ready"`) and the opaque capsule UUID for deep linking—never private capsule content or titles.
- Authentication session tokens are stored in iOS Keychain / Android Keystore via `expo-secure-store`.

## 3. Data Retention & Deletion Policy (AUTH-06)
- **Active Account**: Data is retained only while the user's account exists.
- **Individual Capsule Deletion**: Deleting a capsule immediately deletes the row in `public.capsules`, cascading deletion (`ON DELETE CASCADE`) to `public.capsule_contents` and `public.notification_jobs`.
- **Full Account Deletion**: Triggered from **Settings → Delete Account & Data**.
  1. The app sends an authenticated `POST` request to the `delete-account` Supabase Edge Function.
  2. The Edge Function verifies the caller's JWT and invokes `supabase.auth.admin.deleteUser(user.id)`.
  3. Deleting `auth.users` immediately cascades permanent deletion across `profiles`, `favorite_quotes`, `capsules`, `capsule_contents`, `push_tokens`, and `notification_jobs`.
  4. The app signs out, cancels all scheduled local notifications, and clears local AsyncStorage caches.
- **Backups**: Any automated PostgreSQL point-in-time recovery backups expire automatically per the Supabase project plan retention window (typically 7–30 days).

## Purchases (RevenueCat)
Premium subscriptions are processed by Apple / Google. RevenueCat receives an anonymous app user ID (your account ID if signed in) and purchase receipts to determine entitlement. No capsule content, quotes, or email addresses are sent to RevenueCat.

## Photos & videos in capsules
Attachments are stored in a private Supabase Storage bucket, accessible only to their owner and only after the capsule's unlock date (enforced by database policies on server time). They are deleted when you delete the capsule or your account.

## Unlock notifications
When a capsule unlocks you receive a push notification with generic text only (never the title or content). It is sent to devices that granted notification permission, independent of the daily-reminder toggle.
