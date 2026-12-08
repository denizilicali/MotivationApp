# Local Setup, Deployment & Release Guide

## 1. Prerequisites
- Node.js 20+ (tested on Node 22)
- npm 10+
- Expo CLI / EAS CLI (`npm install -g eas-cli`)
- Supabase CLI (`brew install supabase/tap/supabase`)
- Xcode (for iOS Simulator / TestFlight) and/or Android Studio (for Android Emulator)

## 2. Local App Setup

```bash
cd motivation-app
npm install
cp .env.example .env
```

Fill in `.env` with your Supabase project URL and anon key:
```bash
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
EXPO_PUBLIC_EAS_PROJECT_ID=YOUR_EAS_PROJECT_ID
```

Run tests & type checks:
```bash
npm run typecheck
npm test
```

Start the Expo dev server:
```bash
npx expo start
```

> Note: Guest mode (Daily Motivation, Favorites, Sharing, Settings, Onboarding) works immediately even before connecting Supabase. Cloud-backed Time Capsules and Apple/Google Sign-In require Supabase configuration.

## 3. Supabase Backend Setup

1. Link your Supabase project (or start locally with `supabase start`):
   ```bash
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push   # also creates the private `capsule-media` storage bucket
   ```
2. Run the PostgreSQL RLS & Security verification script against your database:
   ```bash
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_security_test.sql
   ```
3. Configure Auth Providers in the Supabase Dashboard (**Authentication → Providers**):
   - **Apple**: Enable Apple provider, configure Services ID / Bundle ID (`com.keepsake.motivationcapsule`), and add redirect URL `keepsake://auth/callback`.
   - **Google**: Enable Google provider, configure OAuth Client ID/Secret, and add redirect URL `keepsake://auth/callback`.
4. Deploy Edge Functions & secrets:
   ```bash
   supabase secrets set NOTIFICATION_DISPATCH_SECRET="$(openssl rand -hex 32)"
   supabase functions deploy dispatch-capsule-notifications --no-verify-jwt
   supabase functions deploy delete-account
   ```
5. Schedule `dispatch-capsule-notifications` every minute using Supabase `pg_cron` + `pg_net`:
   ```sql
   select cron.schedule(
     'dispatch-capsule-notifications-every-minute',
     '* * * * *',
     $$
     select net.http_post(
       url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/dispatch-capsule-notifications',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'x-dispatch-secret', 'YOUR_NOTIFICATION_DISPATCH_SECRET'
       ),
       body := '{}'::jsonb
     );
     $$
   );
   ```

## 4. EAS Build (iOS & Android)

1. Update `app.json` (`extra.eas.projectId`) and `eas.json` (`submit.production` IDs).
2. Configure EAS secrets for production builds:
   ```bash
   eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_URL --value "https://YOUR_PROJECT_REF.supabase.co"
   eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "YOUR_ANON_KEY"
   eas secret:create --scope project --name EXPO_PUBLIC_EAS_PROJECT_ID --value "YOUR_EAS_PROJECT_ID"
   ```
3. Build preview & production binaries:
   ```bash
   # Internal physical-device testing (required for real push notification & Sign in with Apple verification)
   eas build --platform ios --profile preview
   eas build --platform android --profile preview

   # Production store builds
   eas build --platform ios --profile production
   eas build --platform android --profile production
   ```

## 5. Pre-Launch Real-Device Verification Checklist (Phase 5)
Before submitting to App Store & Google Play, verify on physical iOS and Android devices:
- [ ] Sign in with Apple (iOS native sheet) and Sign in with Google (iOS & Android)
- [ ] Session survives cold app kill & relaunch
- [ ] Daily motivation notification fires at configured local time (no duplicates after changing time)
- [ ] Time capsule locked for +2 minutes cannot be opened early, becomes Ready at unlock time, receives push notification with generic copy, and tapping notification deep-links directly to `/capsule/[id]`
- [ ] Account deletion removes user and cascades all rows in Supabase
- [ ] App icon (`assets/icon.png`), adaptive icon (`assets/adaptive-icon.png`), and splash icon added and referenced in `app.json`
- [ ] Public Privacy Policy URL hosted (mirroring `docs/DATA_RETENTION_PRIVACY.md`) for App Store Connect & Google Play Console
