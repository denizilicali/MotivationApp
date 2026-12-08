-- ============================================================================
-- Migration 002: Row Level Security (RLS) & Server-Validated Capsule RPCs
-- Enforces CAP-03, CAP-05, CAP-06, CAP-07, CAP-08, CAP-09, CAP-10, CAP-12, NOT-04.
-- ============================================================================

-- Enable RLS on every table in public schema
alter table public.profiles enable row level security;
alter table public.push_tokens enable row level security;
alter table public.quotes enable row level security;
alter table public.favorite_quotes enable row level security;
alter table public.capsules enable row level security;
alter table public.capsule_contents enable row level security;
alter table public.notification_jobs enable row level security;

-- ----------------------------------------------------------------------------
-- profiles policies
-- ----------------------------------------------------------------------------
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- push_tokens policies
-- ----------------------------------------------------------------------------
create policy "Users can manage own push tokens"
  on public.push_tokens for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- quotes policies (public read of active quotes; no client writes)
-- ----------------------------------------------------------------------------
create policy "Anyone can read active quotes"
  on public.quotes for select
  to anon, authenticated
  using (active = true);

-- ----------------------------------------------------------------------------
-- favorite_quotes policies
-- ----------------------------------------------------------------------------
create policy "Users can read own favorites"
  on public.favorite_quotes for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can add own favorites"
  on public.favorite_quotes for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can remove own favorites"
  on public.favorite_quotes for delete
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- capsules policies (metadata only)
-- Users can list & delete their own capsules; creation and opening go through
-- server-validated RPCs so unlock_at / opened_at cannot be forged by clients.
-- ----------------------------------------------------------------------------
create policy "Users can view own capsule metadata"
  on public.capsules for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can delete own capsules"
  on public.capsules for delete
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- capsule_contents policies (CRITICAL: CAP-05 & CAP-12)
-- Even if a client queries capsule_contents directly via PostgREST, PostgreSQL
-- refuses to return any row whose parent capsule has unlock_at > now().
-- ----------------------------------------------------------------------------
create policy "Users can read own capsule content ONLY after server unlock_at"
  on public.capsule_contents for select
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1
      from public.capsules c
      where c.id = capsule_contents.capsule_id
        and c.user_id = auth.uid()
        and c.unlock_at <= now()
    )
  );

-- Direct client INSERT/UPDATE/DELETE on capsule_contents are intentionally omitted:
-- creation occurs atomically via create_locked_capsule(), content is immutable once
-- locked, and deletion cascades when the user deletes the parent capsule row.

-- ----------------------------------------------------------------------------
-- notification_jobs policies
-- No policies for anon/authenticated: only service_role (Edge Functions) can read/write.
-- ----------------------------------------------------------------------------

-- ============================================================================
-- Server-Validated RPCs
-- ============================================================================

-- 1. create_locked_capsule
-- Validates future unlock_at strictly against PostgreSQL server clock (now()),
-- creates metadata + isolated content + idempotent notification job atomically.
create or replace function public.create_locked_capsule(
  p_title text,
  p_content text,
  p_unlock_at timestamptz
)
returns table (
  id uuid,
  title text,
  created_at timestamptz,
  unlock_at timestamptz,
  opened_at timestamptz,
  status text,
  server_now timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := now();
  v_clean_title text := trim(coalesce(p_title, ''));
  v_clean_content text := trim(coalesce(p_content, ''));
  v_capsule_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if char_length(v_clean_title) < 1 or char_length(v_clean_title) > 120 then
    raise exception 'Title must be between 1 and 120 characters' using errcode = '22023';
  end if;

  if char_length(v_clean_content) < 1 or char_length(v_clean_content) > 10000 then
    raise exception 'Message must be between 1 and 10,000 characters' using errcode = '22023';
  end if;

  if p_unlock_at is null or p_unlock_at <= v_now then
    raise exception 'Unlock date and time must be in the future' using errcode = '22023';
  end if;

  insert into public.capsules (user_id, title, created_at, unlock_at, status)
  values (v_user_id, v_clean_title, v_now, p_unlock_at, 'locked')
  returning capsules.id into v_capsule_id;

  insert into public.capsule_contents (capsule_id, user_id, content)
  values (v_capsule_id, v_user_id, v_clean_content);

  insert into public.notification_jobs (user_id, capsule_id, scheduled_at, status)
  values (v_user_id, v_capsule_id, p_unlock_at, 'pending')
  on conflict (capsule_id) do nothing;

  return query
  select
    c.id,
    c.title,
    c.created_at,
    c.unlock_at,
    c.opened_at,
    'locked'::text as status,
    v_now as server_now
  from public.capsules c
  where c.id = v_capsule_id;
end;
$$;

revoke all on function public.create_locked_capsule(text, text, timestamptz) from public;
grant execute on function public.create_locked_capsule(text, text, timestamptz) to authenticated;

-- 2. list_user_capsules
-- Returns all capsules for the authenticated user with server-computed effective status
-- and server_now, NEVER returning locked capsule content.
create or replace function public.list_user_capsules()
returns table (
  id uuid,
  title text,
  created_at timestamptz,
  unlock_at timestamptz,
  opened_at timestamptz,
  status text,
  server_now timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := now();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  return query
  select
    c.id,
    c.title,
    c.created_at,
    c.unlock_at,
    c.opened_at,
    case
      when c.opened_at is not null then 'opened'
      when c.unlock_at <= v_now then 'ready'
      else 'locked'
    end::text as status,
    v_now as server_now
  from public.capsules c
  where c.user_id = v_user_id
  order by c.unlock_at asc;
end;
$$;

revoke all on function public.list_user_capsules() from public;
grant execute on function public.list_user_capsules() to authenticated;

-- 3. open_capsule
-- Server-side gatekeeper for opening or re-reading a capsule (CAP-05, CAP-07, CAP-08, CAP-10, CAP-12).
-- Refuses access if unlock_at > now(), marks opened_at on first open, and returns content.
create or replace function public.open_capsule(p_capsule_id uuid)
returns table (
  id uuid,
  title text,
  content text,
  created_at timestamptz,
  unlock_at timestamptz,
  opened_at timestamptz,
  status text,
  server_now timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := now();
  v_capsule public.capsules%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_capsule
  from public.capsules c
  where c.id = p_capsule_id
    and c.user_id = v_user_id;

  if not found then
    raise exception 'Capsule not found' using errcode = 'P0002';
  end if;

  if v_capsule.unlock_at > v_now then
    raise exception 'This capsule is still locked until %', v_capsule.unlock_at
      using errcode = '42501';
  end if;

  if v_capsule.opened_at is null then
    update public.capsules
    set opened_at = v_now,
        status = 'opened'
    where capsules.id = p_capsule_id
      and capsules.user_id = v_user_id;
  end if;

  return query
  select
    c.id,
    c.title,
    cc.content,
    c.created_at,
    c.unlock_at,
    c.opened_at,
    'opened'::text as status,
    v_now as server_now
  from public.capsules c
  join public.capsule_contents cc on cc.capsule_id = c.id
  where c.id = p_capsule_id
    and c.user_id = v_user_id;
end;
$$;

revoke all on function public.open_capsule(uuid) from public;
grant execute on function public.open_capsule(uuid) to authenticated;

-- 4. claim_due_notification_jobs (service_role only)
-- Atomically claims due capsule unlock notification jobs using SKIP LOCKED
-- for idempotent, duplicate-free push delivery (NOT-04).
create or replace function public.claim_due_notification_jobs(p_limit integer default 50)
returns table (
  job_id uuid,
  user_id uuid,
  capsule_id uuid,
  scheduled_at timestamptz,
  attempts integer
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with due as (
    select nj.id
    from public.notification_jobs nj
    where (
      nj.status = 'pending'
      or (nj.status = 'failed' and nj.attempts < 5)
    )
      and nj.scheduled_at <= now()
    order by nj.scheduled_at asc
    limit p_limit
    for update skip locked
  )
  update public.notification_jobs nj
  set status = 'processing',
      attempts = nj.attempts + 1
  from due
  where nj.id = due.id
  returning nj.id as job_id, nj.user_id, nj.capsule_id, nj.scheduled_at, nj.attempts;
end;
$$;

revoke all on function public.claim_due_notification_jobs(integer) from public, anon, authenticated;
grant execute on function public.claim_due_notification_jobs(integer) to service_role;
