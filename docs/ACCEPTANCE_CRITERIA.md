# Acceptance Criteria Status Matrix

> Status legend:
> - **Implemented & Automated Test Passing**: Implemented in code and verified by Jest / RNTL (or SQL test script).
> - **Implemented — Needs Live Environment / Device Test**: Implemented in code; requires real Supabase project, OAuth credentials, or physical iOS/Android device to verify end-to-end (not claimed as production-tested from mocks alone).

## Feature 1: Daily Motivation

| ID | Criterion | Implementation | Verification Status |
| --- | --- | --- | --- |
| MOT-01 | A quote is displayed on the home screen | `app/(tabs)/index.tsx`, `src/components/QuoteCard.tsx` | Implemented & Automated Test Passing |
| MOT-02 | The quote remains consistent throughout the day | `selectDailyQuote` in `src/services/quoteService.ts` | Implemented & Automated Test Passing |
| MOT-03 | A new quote is selected on the next calendar day | `getLocalCalendarDayNumber`, `useDailyQuote` midnight + AppState check | Implemented & Automated Test Passing |
| MOT-04 | Users can add and remove favorite quotes | `toggleFavoriteQuote`, `app/favorites.tsx` | Implemented & Automated Test Passing |
| MOT-05 | Users can share quotes using native sharing | `shareQuote` via React Native `Share.share` | Implemented & Automated Test Passing |
| MOT-06 | Users can configure daily notification times | `app/onboarding.tsx`, `app/(tabs)/settings.tsx`, `TimePickerModal` | Implemented & Automated Test Passing |
| MOT-07 | Notification scheduling avoids duplicate daily notifications | `cancelAllDailyNotifications` before `scheduleNotificationAsync` | Implemented & Automated Test Passing |
| MOT-08 | Application works when notification permission is denied | Graceful handling in `notificationService.ts` & Settings callout | Implemented & Automated Test Passing |

## Feature 2: Time Capsules

| ID | Criterion | Implementation | Verification Status |
| --- | --- | --- | --- |
| CAP-01 | Create capsule with title and message | `app/capsule/create.tsx`, `src/lib/validation.ts` | Implemented & Automated Test Passing |
| CAP-02 | Select future unlock date and time | Date/time picker + presets in `app/capsule/create.tsx` | Implemented & Automated Test Passing |
| CAP-03 | Past or current timestamps are rejected | Client `validateCapsuleInput` + server `create_locked_capsule` RPC | Implemented & Automated Test Passing (client); SQL script ready for Postgres |
| CAP-04 | Locking requires explicit confirmation | `ConfirmDialog` on Preview step in `app/capsule/create.tsx` | Implemented & Automated Test Passing |
| CAP-05 | Locked content inaccessible via UI or API before unlock time | `capsule_contents` RLS (`unlock_at <= now()`) + `open_capsule` RPC | Implemented & Automated Test Passing (service); SQL test in `supabase/tests/rls_security_test.sql` |
| CAP-06 | Capsule becomes available automatically at unlock time | Server-computed status in `list_user_capsules` + AppState refresh | Implemented & Automated Test Passing |
| CAP-07 | Users can open an available capsule | `app/capsule/[id].tsx`, `open_capsule` RPC | Implemented & Automated Test Passing |
| CAP-08 | Opened capsules remain accessible | `opened_at` persisted, readable anytime in `app/capsule/[id].tsx` | Implemented & Automated Test Passing |
| CAP-09 | Users can delete their capsules | `deleteCapsule`, RLS delete policy, `ON DELETE CASCADE` | Implemented & Automated Test Passing |
| CAP-10 | Users cannot access another user's capsules | Strict `auth.uid() = user_id` RLS + RPC ownership checks | Implemented — Verify against live Postgres via `supabase/tests/rls_security_test.sql` |
| CAP-11 | Capsules remain associated with account across devices | Cloud PostgreSQL storage keyed by `auth.users.id` | Implemented — Needs Live Environment / Device Test |
| CAP-12 | Unlock validation uses server-side timestamps | PostgreSQL `now()` in RLS & all capsule RPCs | Implemented & Automated Test Passing (service); SQL script ready |

## Feature 3: Capsule Library

| ID | Criterion | Implementation | Verification Status |
| --- | --- | --- | --- |
| LIB-01 | All user capsules displayed correctly | `app/(tabs)/capsules.tsx`, sorted by `unlock_at` | Implemented & Automated Test Passing |
| LIB-02 | Capsule states are visually distinguishable | Ready / Locked / Opened sections, icons & `Badge` tones | Implemented & Automated Test Passing |
| LIB-03 | Locked capsule contents remain hidden | `list_user_capsules` never returns `content` | Implemented & Automated Test Passing |
| LIB-04 | Available capsules can be opened | Row tap routes to `/capsule/[id]` with Break Seal flow | Implemented & Automated Test Passing |
| LIB-05 | Empty states provide a clear call to action | `EmptyStateView` with "Write to Your Future Self" CTA | Implemented & Automated Test Passing |

## Feature 4: Authentication & Onboarding

| ID | Criterion | Implementation | Verification Status |
| --- | --- | --- | --- |
| AUTH-01 | Users can explore app without authentication | Guest onboarding option; Home, Favorites, Settings work offline | Implemented & Automated Test Passing |
| AUTH-02 | Authenticate using Apple or Google | `authService.ts` (`expo-apple-authentication` + Supabase OAuth) | Implemented — Needs Live Environment / Device Test |
| AUTH-03 | Sessions persist across app restarts | Supabase Auth + `expo-secure-store` chunked adapter | Implemented — Needs Live Environment / Device Test |
| AUTH-04 | User preferences persist correctly | `preferencesService.ts` (AsyncStorage + Supabase `profiles`) | Implemented & Automated Test Passing (local); cloud sync needs live Supabase |
| AUTH-05 | Authentication errors handled gracefully | Typed `AuthActionResult` & inline UI errors in `onboarding.tsx` & `auth.tsx` | Implemented |
| AUTH-06 | Account deletion removes associated personal data | `supabase/functions/delete-account` + local storage wipe | Implemented — Needs Live Environment Test |

## Feature 5: Push Notifications

| ID | Criterion | Implementation | Verification Status |
| --- | --- | --- | --- |
| NOT-01 | Daily notifications scheduled at configured local time | `syncDailyMotivationSchedule` CALENDAR trigger | Implemented & Automated Test Passing (mocked); Needs Real-Device Test |
| NOT-02 | Capsule notifications triggered when unlock time is reached | `notification_jobs` + `dispatch-capsule-notifications` Edge Function | Implemented — Needs Live Environment / Real-Device Test |
| NOT-03 | Notifications support deep linking | `extractDeepLinkFromNotification` + root layout listener | Implemented & Automated Test Passing (unit); Needs Real-Device Test |
| NOT-04 | Duplicate notifications prevented | Local cancel-before-schedule + `UNIQUE(capsule_id)` + `SKIP LOCKED` | Implemented & Automated Test Passing (local) |
| NOT-05 | Permission denial does not break the app | Non-throwing permission flow + Settings link | Implemented & Automated Test Passing |
| NOT-06 | Notification settings can be modified | Settings toggle & `TimePickerModal` rescheduling | Implemented & Automated Test Passing |
| NOT-07 | Time zones and DST transitions handled correctly | Local CALENDAR trigger + UTC DB timestamps + dynamic TZ sync | Implemented & Automated Test Passing (unit); Needs Real-Device Test |
| NOT-08 | Delivery failures do not prevent capsules from becoming available | Capsule unlock status computed from `unlock_at <= now()`, decoupled from `notification_jobs` | Implemented & Verified by Architecture |
