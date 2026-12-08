-- ============================================================================
-- Migration 001: Initial Schema for Daily Motivation & Time Capsule MVP
-- All timestamps are stored in UTC (timestamptz).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. profiles
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  language text not null default 'en' check (language in ('en', 'de', 'es')),
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  notification_time text not null default '08:30'
    check (notification_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  notification_enabled boolean not null default false
);

-- Automatically provision a profile row whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. push_tokens
-- ----------------------------------------------------------------------------
create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text not null unique check (char_length(expo_push_token) between 10 and 255),
  platform text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);

create index idx_push_tokens_user_id on public.push_tokens(user_id);

-- ----------------------------------------------------------------------------
-- 3. quotes
-- ----------------------------------------------------------------------------
create table public.quotes (
  id text primary key,
  text text not null check (char_length(trim(text)) > 0),
  language text not null default 'en' check (language in ('en', 'de', 'es')),
  category text not null default 'reflection',
  active boolean not null default true,
  sort_order integer not null,
  created_at timestamptz not null default now()
);

create index idx_quotes_language_active on public.quotes(language, active, sort_order);

-- ----------------------------------------------------------------------------
-- 4. favorite_quotes
-- ----------------------------------------------------------------------------
create table public.favorite_quotes (
  user_id uuid not null references auth.users(id) on delete cascade,
  quote_id text not null references public.quotes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, quote_id)
);

create index idx_favorite_quotes_user_id on public.favorite_quotes(user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 5. capsules (metadata only; private body stored in capsule_contents)
-- ----------------------------------------------------------------------------
create table public.capsules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  created_at timestamptz not null default now(),
  unlock_at timestamptz not null,
  opened_at timestamptz,
  status text not null default 'locked'
    check (status in ('draft', 'locked', 'ready', 'opened')),
  constraint capsules_unlock_after_create check (unlock_at > created_at),
  constraint capsules_opened_after_unlock check (opened_at is null or opened_at >= unlock_at)
);

create index idx_capsules_user_unlock on public.capsules(user_id, unlock_at asc);

-- ----------------------------------------------------------------------------
-- 6. capsule_contents (isolated private body protected by server-time RLS)
-- ----------------------------------------------------------------------------
create table public.capsule_contents (
  capsule_id uuid primary key references public.capsules(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 10000)
);

create index idx_capsule_contents_user_id on public.capsule_contents(user_id);

-- ----------------------------------------------------------------------------
-- 7. notification_jobs (idempotent queue for capsule unlock push notifications)
-- ----------------------------------------------------------------------------
create table public.notification_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  capsule_id uuid not null unique references public.capsules(id) on delete cascade,
  scheduled_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  attempts integer not null default 0,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_notification_jobs_due
  on public.notification_jobs(status, scheduled_at)
  where status in ('pending', 'failed');
