# Architecture Decisions — Keepsake (Daily Motivation & Time Capsule MVP)

## 1. High-Level Structure

Keepsake is structured as a modular Expo + React Native + TypeScript application backed by Supabase (PostgreSQL + Auth + Edge Functions), with no extraneous microservices or infrastructure.

- `app/`: Expo Router file-based navigation (screens only; minimal business logic).
- `src/services/`: Domain services encapsulating Supabase RPCs, quote selection, notification scheduling, auth flows, and preference persistence.
- `src/context/` & `src/hooks/`: Reactive state management (`AuthContext`, `PreferencesContext`, `useDailyQuote`, `useCapsules`).
- `src/lib/`: Cross-cutting primitives (`supabase.ts` with `expo-secure-store` chunked token storage, PII-redacting `logger.ts`, strict `validation.ts`).
- `src/components/`: Reusable minimalist design system (`ui/*`) and domain components (`QuoteCard`, `CapsuleRow`, `CapsuleSeal`, `TimePickerModal`).
- `supabase/`: PostgreSQL migrations, RLS policies, server-validated RPCs, SQL RLS verification script, and two small Edge Functions (`dispatch-capsule-notifications` and `delete-account`).

## 2. Preventing Premature Capsule Access (CAP-05, CAP-10, CAP-12)

A core invariant of the app is that **locked capsule contents must never be accessible through the UI or direct API calls before the server-validated unlock timestamp**.

### Design Decision: Separate `capsules` and `capsule_contents` Tables + Server RPCs
- `public.capsules` stores metadata only (`id`, `user_id`, `title`, `created_at`, `unlock_at`, `opened_at`, `status`). Users may `SELECT` and `DELETE` their own rows via RLS.
- `public.capsule_contents` stores the private message body (`capsule_id`, `user_id`, `content`). Its PostgreSQL RLS `SELECT` policy strictly requires:
  ```sql
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.capsules c
    WHERE c.id = capsule_contents.capsule_id
      AND c.user_id = auth.uid()
      AND c.unlock_at <= now()
  )
  ```
- Direct client `INSERT`/`UPDATE` on `capsules` and `capsule_contents` are intentionally omitted. Instead:
  - `create_locked_capsule(p_title, p_content, p_unlock_at)` validates `p_unlock_at > now()` against the **PostgreSQL UTC server clock**, inserts metadata + content + an idempotent `notification_jobs` row in one transaction.
  - `list_user_capsules()` returns metadata plus `server_now` and server-computed status (`locked` / `ready` / `opened`), never returning `content`.
  - `open_capsule(p_capsule_id)` re-checks `unlock_at <= now()` on the server, records `opened_at` on first open, and returns `content`.

Even if a user tampers with their device clock or calls PostgREST directly with their valid JWT, locked capsule text cannot be read before server `now() >= unlock_at`.

## 3. Daily Motivation Selection (MOT-01..MOT-03)

- 2,162 verified, attributed quotes from classical philosophers and renowned scientists (1,100 English across 182 authors + 1,062 German across 158 authors, zero duplicates per language, sourced from Public Domain / Wikiquote verified sections) are bundled in `src/data/quotes.en.json` and `src/data/quotes.de.json` and mirrored with identical IDs (`en-0001`..`en-1100`, `de-0001`..`de-1062`) in `public.quotes`.
- Authors are round-robin interleaved across `sort_order` so consecutive calendar days do not repeat the same author.
- Selection uses `Math.floor(Date.UTC(year, month, day) / 86_400_000) % quotes.length`, computed from the user's **local calendar date** (`YYYY-MM-DD`).
  - Identical throughout the entire local calendar day (including offline and across restarts).
  - Guaranteed to advance by 1 on the next calendar day, immune to DST 23-hour or 25-hour days.
- `useDailyQuote` listens to `AppState` resume events and sets a local midnight timer so the UI refreshes automatically at day rollover.

## 4. Notifications & Time Zones (NOT-01..NOT-08)

- **Daily Motivation**: Scheduled locally with `expo-notifications` using `SchedulableTriggerInputTypes.CALENDAR` (`hour`, `minute`, `repeats: true`). Native iOS/Android calendar triggers automatically adapt to time zone travel and Daylight Saving Time transitions. Prior daily notification identifiers are always cancelled before scheduling a new one to prevent duplicates.
- **Time Capsule Unlock**: When a capsule is locked, `create_locked_capsule` inserts one row into `notification_jobs` (enforced by a `UNIQUE(capsule_id)` constraint). The `dispatch-capsule-notifications` Edge Function (protected by `X-Dispatch-Secret`) atomically claims due jobs via `claim_due_notification_jobs()` using `FOR UPDATE SKIP LOCKED` and sends generic push notifications via Expo Push API.
  - **Privacy**: Push payloads never contain the capsule's title or message text.
  - **Resilience**: Capsule unlock availability is determined strictly from `unlock_at <= now()`, never gated on push delivery success.
