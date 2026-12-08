# Keepsake — Daily Motivation & Time Capsule MVP

> *"A message for today. A memory for tomorrow."*

A minimalist, production-ready Expo (React Native + TypeScript) mobile application for iOS and Android backed by Supabase (PostgreSQL, Auth, Row Level Security, Edge Functions).

## Core Capabilities
- **Daily Motivation**: 2,162 curated quotes from classical philosophers & scientists (1,100 English + 1,062 German, zero duplicates — ~3 years without repetition per language), author attribution, deterministic one-per-calendar-day selection, automatic day rollover, saved favorites, native sharing, and configurable local daily notifications (DST & timezone aware, duplicate-free, graceful permission-denied support).
- **Time Capsules**: Compose drafts, choose quick unlock presets (1 week / 1 month / 6 months / 1 year / 3 years / 5 years) or any date, attach photos & videos (Premium), preview, confirm locking, store private contents protected by PostgreSQL Row Level Security (`unlock_at <= now()` evaluated strictly against server time), automatic availability at unlock time, meaningful seal-breaking opening experience, preserved opened memories, and deletion.
- **Capsule Library**: Clear distinction between **Ready to Open**, **Sealed & Waiting**, and **Opened Memories**, sorted by unlock date, with meaningful empty & error states.
- **Minimal Onboarding & Auth**: Guest exploration, Apple & Google authentication via Supabase Auth + `expo-secure-store`, persistent sessions, multi-language support (`en`, `de`, `es`), and full account + personal data deletion.
- **Keepsake Premium**: RevenueCat-powered subscription (monthly/yearly) unlocking unlimited sealed capsules, saved messages and photo/video attachments; free tier keeps 3 sealed capsules and 10 saved messages. See [Monetization](docs/MONETIZATION.md).
- **Push Notifications**: Local calendar-triggered daily reminders and idempotent server-dispatched capsule unlock notifications with deep linking and zero private content exposure.

## Project Structure
```text
motivation-app/
├── app/                   # Expo Router screens (Onboarding, Tabs, Create/Open Capsule, Auth, Favorites, Privacy)
├── src/
│   ├── components/        # Minimalist design system & domain components
│   ├── context/           # AuthContext & PreferencesContext
│   ├── data/              # 2,162 curated quotes (EN + DE)
│   ├── hooks/             # useDailyQuote & useCapsules
│   ├── i18n/              # English (default), German, Spanish translations
│   ├── lib/               # Supabase client (SecureStore), PII-safe logger, validation
│   ├── services/          # Quotes, Capsules, Auth, Notifications, Preferences
│   ├── theme/             # Design tokens (warm paper, charcoal ink, antique bronze, botanical sage)
│   └── types/             # TypeScript domain & database types
├── supabase/
│   ├── migrations/        # Schema, strict RLS & server-validated RPCs, 110 seeded quotes
│   ├── functions/         # dispatch-capsule-notifications & delete-account Edge Functions
│   └── tests/             # PostgreSQL RLS security verification script
├── __tests__/             # Jest + React Native Testing Library unit & screen tests
└── docs/                  # Architecture, Acceptance Criteria matrix, Privacy Policy, Release Guide
```

## Documentation
- [Architecture & Security Model](docs/ARCHITECTURE.md)
- [Acceptance Criteria Matrix](docs/ACCEPTANCE_CRITERIA.md)
- [Data Retention & Privacy Policy](docs/DATA_RETENTION_PRIVACY.md)
- [Monetization & RevenueCat Setup](docs/MONETIZATION.md)
- [Local Setup, Supabase & EAS Release Guide](docs/RELEASE_GUIDE.md)
- [Google Play release guide](docs/PLAY_STORE.md)

## Quick Start
```bash
npm install
cp .env.example .env
npm run typecheck
npm test
npx expo start
```
